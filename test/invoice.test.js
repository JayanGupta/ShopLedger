'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, sku, name, hsn, gstRate, price, qty) {
  return { id, sku, name, hsn, gstRate, price, qty };
}

function calculateBoth(order) {
  return {
    invoiceFigures: invoice.computeInvoiceFigures(order),
    pricingFigures: pricing.computeTotals(order.items, order.coupon || '')
  };
}

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% lines without a coupon', function () {
  const order = {
    id: 1001,
    coupon: '',
    subtotal: 780,
    discount: 0,
    tax: 70.5,
    total: 850.5,
    items: [
      item(2, 'GRN-002', 'Unpolished Toor Dal 1kg', '0713', 5, 165, 2),
      item(6, 'DRY-001', 'A2 Gir Cow Ghee 500ml', '0405', 12, 450, 1)
    ]
  };
  const { invoiceFigures, pricingFigures } = calculateBoth(order);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 780,
    discount: 0,
    tax: 70.5,
    cgst: 35.25,
    sgst: 35.25,
    total: 850.5,
    rows: [
      {
        name: 'Unpolished Toor Dal 1kg',
        sku: 'GRN-002',
        hsn: '0713',
        qty: 2,
        price: 165,
        gstPercent: 5,
        line: 330,
        lineTax: 16.5
      },
      {
        name: 'A2 Gir Cow Ghee 500ml',
        sku: 'DRY-001',
        hsn: '0405',
        qty: 1,
        price: 450,
        gstPercent: 12,
        line: 450,
        lineTax: 54
      }
    ]
  });
  assert.equal(pricingFigures.tax, 70.5);
  assert.equal(pricingFigures.total, 850.5);
});

test('invoice matches checkout for #1002 SAVE10 discount before GST', function () {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    total: 963.9,
    items: [
      item(1, 'GRN-001', 'Indrayani Basmati Rice 5kg', '1006', 5, 640, 1),
      item(4, 'OIL-001', 'Cold-Pressed Sunflower Oil 1L', '1512', 5, 190, 2)
    ]
  };
  const { invoiceFigures, pricingFigures } = calculateBoth(order);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      {
        name: 'Indrayani Basmati Rice 5kg',
        sku: 'GRN-001',
        hsn: '1006',
        qty: 1,
        price: 640,
        gstPercent: 5,
        line: 640,
        lineTax: 28.8
      },
      {
        name: 'Cold-Pressed Sunflower Oil 1L',
        sku: 'OIL-001',
        hsn: '1512',
        qty: 2,
        price: 190,
        gstPercent: 5,
        line: 380,
        lineTax: 17.1
      }
    ]
  });
  assert.equal(pricingFigures.discount, 102);
  assert.equal(pricingFigures.tax, 45.9);
  assert.equal(pricingFigures.total, 963.9);
});

test('invoice matches checkout for #1004 SAVE10 cap before GST', function () {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    total: 2194.5,
    items: [
      item(5, 'OIL-002', 'Cold-Pressed Groundnut Oil 5L', '1508', 5, 1120, 2)
    ]
  };
  const { invoiceFigures, pricingFigures } = calculateBoth(order);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      {
        name: 'Cold-Pressed Groundnut Oil 5L',
        sku: 'OIL-002',
        hsn: '1508',
        qty: 2,
        price: 1120,
        gstPercent: 5,
        line: 2240,
        lineTax: 104.5
      }
    ]
  });
  assert.equal(pricingFigures.discount, 150);
  assert.equal(pricingFigures.tax, 104.5);
  assert.equal(pricingFigures.total, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 all 18% items without a coupon match pricing', function () {
  const order = {
    id: 1008,
    coupon: '',
    subtotal: 500,
    discount: 0,
    tax: 90,
    total: 590,
    items: [
      item(8, 'BEV-001', 'Assam CTC Masala Chai 250g', '0902', 18, 140, 1),
      item(12, 'BEV-003', 'Kokum Sherbet Concentrate 750ml', '2106', 18, 180, 2)
    ]
  };
  const { invoiceFigures, pricingFigures } = calculateBoth(order);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      {
        name: 'Assam CTC Masala Chai 250g',
        sku: 'BEV-001',
        hsn: '0902',
        qty: 1,
        price: 140,
        gstPercent: 18,
        line: 140,
        lineTax: 25.2
      },
      {
        name: 'Kokum Sherbet Concentrate 750ml',
        sku: 'BEV-003',
        hsn: '2106',
        qty: 2,
        price: 180,
        gstPercent: 18,
        line: 360,
        lineTax: 64.8
      }
    ]
  });
  assert.equal(pricingFigures.tax, 90);
  assert.equal(pricingFigures.total, 590);
});

test('invoice uses checkout HSN GST and applies the capped coupon before tax', function () {
  const items = [
    {
      id: 5,
      sku: 'OIL-002',
      name: 'Cold-Pressed Groundnut Oil 5L',
      hsn: '1508',
      price: 1120,
      qty: 2
    }
  ];
  const coupon = 'SAVE10';
  const order = { id: 1004, coupon, items };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(items, coupon);
  const expectedRows = pricingFigures.lines.map(function (line, index) {
    return {
      name: items[index].name,
      sku: items[index].sku,
      hsn: line.hsn,
      qty: items[index].qty,
      price: items[index].price,
      gstPercent: line.gstPercent,
      line: line.gross,
      lineTax: line.tax
    };
  });

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: pricingFigures.subtotal,
    discount: pricingFigures.discount,
    tax: pricingFigures.tax,
    cgst: pricingFigures.cgst,
    sgst: pricingFigures.sgst,
    total: pricingFigures.total,
    rows: expectedRows
  });
});
