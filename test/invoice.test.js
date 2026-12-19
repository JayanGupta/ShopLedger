'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'order #1001 mixed 5% and 12% slabs, no coupon',
    coupon: '',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
      { name: 'Ghee', price: 450, qty: 1, hsn: '0405', gstRate: 12 }
    ],
    expected: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rates: [5, 12] },
    checkout: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 }
  },
  {
    name: 'order #1002 SAVE10',
    coupon: 'SAVE10',
    items: [{ name: 'Mixed basket', price: 1000, qty: 1, hsn: '1006', gstRate: 5 }],
    expected: { subtotal: 1000, discount: 100, tax: 45, cgst: 22.5, sgst: 22.5, total: 945, rates: [5] },
    checkout: { subtotal: 1000, discount: 100, tax: 45, cgst: 22.5, sgst: 22.5, total: 945 }
  },
  {
    name: 'order #1004 SAVE10 at ₹2,240, cap applies',
    coupon: 'SAVE10',
    items: [{ name: 'Wholesale basket', price: 2240, qty: 1, hsn: '0902', gstRate: 18 }],
    expected: { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2, rates: [18] },
    checkout: { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2 }
  },
  {
    name: 'order #1008 all 18%, no coupon',
    coupon: '',
    items: [{ name: 'Tea', price: 140, qty: 2, hsn: '0902', gstRate: 18 }],
    expected: { subtotal: 280, discount: 0, tax: 50.4, cgst: 25.2, sgst: 25.2, total: 330.4, rates: [18] },
    checkout: { subtotal: 280, discount: 0, tax: 50.4, cgst: 25.2, sgst: 25.2, total: 330.4 }
  }
];

for (const example of cases) {
  test(`FIXED BEHAVIOUR: invoice figures match checkout for ${example.name}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
    const checkoutFigures = pricing.computeTotals(example.items, example.coupon);

    assert.deepEqual(
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map(key => [key, invoiceFigures[key]])),
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map(key => [key, example.expected[key]]))
    );
    assert.deepEqual(invoiceFigures.rows.map(row => row.gstPercent), example.expected.rates);
    assert.deepEqual(
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map(key => [key, checkoutFigures[key]])),
      example.checkout
    );
  });
}

for (const example of cases) {
  test(`CORRECT BEHAVIOUR: invoice matches checkout for ${example.name}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
    const checkoutFigures = pricing.computeTotals(example.items, example.coupon);

    for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(invoiceFigures[key], checkoutFigures[key], `${key} should match checkout`);
    }
    assert.deepEqual(invoiceFigures.rows.map(row => row.gstPercent), checkoutFigures.lines.map(line => line.gstPercent));
    assert.deepEqual(invoiceFigures.rows.map(row => row.lineTax), checkoutFigures.lines.map(line => line.tax));
  });
}
