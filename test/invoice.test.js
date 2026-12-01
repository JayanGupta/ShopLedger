'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// The current order route persists HSN but no gstRate. Keep the property
// explicit here: invoice.js falls back to the configured default when absent.
function item(name, price, qty, hsn) {
  return { name, price, qty, hsn, gstRate: undefined };
}

function calculate(items, coupon) {
  const order = { items, coupon };
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(items, coupon)
  };
}

function assertInvoice(actual, expected) {
  assert.deepEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    cgst: actual.cgst,
    sgst: actual.sgst,
    total: actual.total,
    rows: actual.rows.map(({ hsn, qty, price, gstPercent, line, lineTax }) =>
      ({ hsn, qty, price, gstPercent, line, lineTax }))
  }, expected);
}

test('FIXED BEHAVIOUR: #1001 mixed 5% and 18% HSNs use their configured slabs', () => {
  const { invoice: figures, checkout } = calculate([
    item('Assam CTC Masala Chai 250g', 140, 2, '0902'),
    item('Unpolished Toor Dal 1kg', 165, 2, '0713')
  ], '');

  assertInvoice(figures, {
    subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9,
    rows: [
      { hsn: '0902', qty: 2, price: 140, gstPercent: 18, line: 280, lineTax: 50.4 },
      { hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 }
    ]
  });
  assert.deepEqual({ subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 });
});

test('FIXED BEHAVIOUR: #1002 SAVE10 is apportioned across HSN-taxed lines before tax', () => {
  const { invoice: figures, checkout } = calculate([
    item('Indrayani Basmati Rice 5kg', 640, 1, '1006'),
    item('Cold-Pressed Sunflower Oil 1L', 190, 2, '1512')
  ], 'SAVE10');

  assertInvoice(figures, {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
    rows: [
      { hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.deepEqual({ subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
});

test('FIXED BEHAVIOUR: #1004 SAVE10 honors its ₹150 cap before calculating HSN GST', () => {
  const { invoice: figures, checkout } = calculate([
    item('Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508')
  ], 'SAVE10');

  assertInvoice(figures, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    rows: [
      { hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.deepEqual({ subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('CURRENT BEHAVIOUR: #1008 all-18% HSN lines and no coupon happen to match checkout', () => {
  const { invoice: figures, checkout } = calculate([
    item('Assam CTC Masala Chai 250g', 140, 1, '0902'),
    item('Kokum Sherbet Concentrate 750ml', 180, 2, '2106')
  ], '');

  assertInvoice(figures, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    rows: [
      { hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.deepEqual({ subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 500, discount: 0, tax: 90, total: 590 });
});

test('FIXED BEHAVIOUR: invoice totals and per-line GST match checkout for representative orders', () => {
  const cases = [
    {
      items: [
        item('Assam CTC Masala Chai 250g', 140, 2, '0902'),
        item('Unpolished Toor Dal 1kg', 165, 2, '0713')
      ],
      coupon: ''
    },
    {
      items: [
        item('Indrayani Basmati Rice 5kg', 640, 1, '1006'),
        item('Cold-Pressed Sunflower Oil 1L', 190, 2, '1512')
      ],
      coupon: 'SAVE10'
    },
    {
      items: [item('Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508')],
      coupon: 'SAVE10'
    },
    {
      items: [
        item('Assam CTC Masala Chai 250g', 140, 1, '0902'),
        item('Kokum Sherbet Concentrate 750ml', 180, 2, '2106')
      ],
      coupon: ''
    }
  ];

  for (const { items, coupon } of cases) {
    const { invoice: figures, checkout } = calculate(items, coupon);

    assert.deepEqual({
      subtotal: figures.subtotal,
      discount: figures.discount,
      tax: figures.tax,
      cgst: figures.cgst,
      sgst: figures.sgst,
      total: figures.total
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    });
    assert.deepEqual(figures.rows.map(({ hsn, qty, price, gstPercent, line, lineTax }) =>
      ({ hsn, qty, price, gstPercent, line, lineTax })), checkout.lines.map((line, index) => ({
      hsn: line.hsn,
      qty: items[index].qty,
      price: items[index].price,
      gstPercent: line.gstPercent,
      line: line.gross,
      lineTax: line.tax
    })));
  }
});
