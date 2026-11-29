'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// The order route stores HSN but no gstRate, so null represents the absent
// gstRate on persisted order lines while keeping the field explicit here.
function item(name, sku, hsn, price, qty) {
  return { name, sku, hsn, price, qty, gstRate: null };
}

function compare(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(order.items, order.coupon)
  };
}

test('Invoice figures and GST lines match checkout for representative orders', function () {
  const orders = [
    {
      id: 1001,
      coupon: '',
      items: [
        item('Unpolished Toor Dal 1kg', 'GRN-002', '0713', 165, 2),
        item('Pasteurized Table Butter 500g', 'DRY-002', '0405', 260, 1)
      ]
    },
    {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        item('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1),
        item('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2)
      ]
    },
    {
      id: 1004,
      coupon: 'SAVE10',
      items: [item('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2)]
    },
    {
      id: 1008,
      coupon: '',
      items: [
        item('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1),
        item('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2)
      ]
    }
  ];

  for (const order of orders) {
    const result = compare(order);
    assert.deepEqual(
      {
        subtotal: result.invoice.subtotal,
        discount: result.invoice.discount,
        tax: result.invoice.tax,
        cgst: result.invoice.cgst,
        sgst: result.invoice.sgst,
        total: result.invoice.total,
        rows: result.invoice.rows.map(function (row) {
          return { hsn: row.hsn, gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
        })
      },
      {
        subtotal: result.checkout.subtotal,
        discount: result.checkout.discount,
        tax: result.checkout.tax,
        cgst: result.checkout.cgst,
        sgst: result.checkout.sgst,
        total: result.checkout.total,
        rows: result.checkout.lines.map(function (line) {
          return { hsn: line.hsn, gstPercent: line.gstPercent, line: line.gross, lineTax: line.tax };
        })
      },
      'invoice should reproduce the checkout figures for order #' + order.id
    );
  }
});

test('REGRESSION: #1001 invoice uses per-line 5% and 12% HSN slabs', function () {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      item('Unpolished Toor Dal 1kg', 'GRN-002', '0713', 165, 2),
      item('Pasteurized Table Butter 500g', 'DRY-002', '0405', 260, 1)
    ]
  };
  const result = compare(order);

  assert.deepEqual(result.invoice, {
    subtotal: 590,
    discount: 0,
    tax: 47.7,
    cgst: 23.85,
    sgst: 23.85,
    total: 637.7,
    rows: [
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
      { name: 'Pasteurized Table Butter 500g', sku: 'DRY-002', hsn: '0405', qty: 1, price: 260, gstPercent: 12, line: 260, lineTax: 31.2 }
    ]
  });
  assert.deepEqual(
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount, tax: result.checkout.tax, cgst: result.checkout.cgst, sgst: result.checkout.sgst, total: result.checkout.total },
    { subtotal: 590, discount: 0, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7 }
  );
});

test('REGRESSION: #1002 invoice applies SAVE10 before GST at HSN rates', function () {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      item('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1),
      item('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2)
    ]
  };
  const result = compare(order);

  assert.deepEqual(result.invoice, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.deepEqual(
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount, tax: result.checkout.tax, cgst: result.checkout.cgst, sgst: result.checkout.sgst, total: result.checkout.total },
    { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  );
});

test('REGRESSION: #1004 invoice honors SAVE10 maximum discount on ₹2,240', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [item('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2)]
  };
  const result = compare(order);

  assert.deepEqual(result.invoice, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.deepEqual(
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount, tax: result.checkout.tax, cgst: result.checkout.cgst, sgst: result.checkout.sgst, total: result.checkout.total },
    { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  );
});

test('CURRENT BEHAVIOUR: #1008 all-18% lines without coupon match checkout totals', function () {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      item('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1),
      item('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2)
    ]
  };
  const result = compare(order);

  assert.deepEqual(result.invoice, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.deepEqual(
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount, tax: result.checkout.tax, cgst: result.checkout.cgst, sgst: result.checkout.sgst, total: result.checkout.total },
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  );
});
