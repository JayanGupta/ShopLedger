'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: order 1001 uses 5% and 12% HSN slabs',
    coupon: '',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1 }
    ],
    expected: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rates: [5, 12] }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1002 applies SAVE10 before HSN tax',
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { name: 'Butter', sku: 'DRY-002', hsn: '0405', price: 450, qty: 1 }
    ],
    expected: { subtotal: 1090, discount: 109, tax: 77.4, cgst: 38.7, sgst: 38.7, total: 1058.4, rates: [5, 12] }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1004 enforces SAVE10 max discount cap',
    coupon: 'SAVE10',
    items: [
      { name: 'Wholesale basket', sku: 'BULK-1004', hsn: '0902', price: 2240, qty: 1 }
    ],
    expected: { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2, rates: [18] }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1008 all-18% no-coupon invoice uses 18% rate',
    coupon: '',
    items: [
      { name: 'Tea', sku: 'TEA-001', hsn: '0902', price: 800, qty: 1 },
      { name: 'Coffee', sku: 'COF-001', hsn: '0901', price: 200, qty: 1 }
    ],
    expected: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180, rates: [18, 18] }
  }
];

for (const sample of cases) {
  test(sample.name, () => {
    const order = { items: sample.items, coupon: sample.coupon };
    const actual = invoice.computeInvoiceFigures(order);
    const checkedOut = pricing.computeTotals(sample.items, sample.coupon);
    assert.deepEqual(
      { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, cgst: actual.cgst, sgst: actual.sgst, total: actual.total, rates: actual.rows.map(row => row.gstPercent) },
      sample.expected
    );
    for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(actual[field], checkedOut[field], field);
    }
    assert.deepEqual(actual.rows.map(row => row.lineTax), checkedOut.lines.map(line => line.tax));
  });
}


test('Invoice matches checkout GST and capped discount for mixed HSN items', () => {
  const items = [
    { name: 'Rice', hsn: '1006', price: 1340, qty: 1 },
    { name: 'Ghee', hsn: '0405', price: 900, qty: 1 }
  ];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const result = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  assert.equal(result.subtotal, checkout.subtotal);
  assert.equal(result.discount, checkout.discount);
  assert.equal(result.tax, checkout.tax);
  assert.equal(result.cgst, checkout.cgst);
  assert.equal(result.sgst, checkout.sgst);
  assert.equal(result.total, checkout.total);
  assert.deepEqual(result.rows.map(row => row.gstPercent), checkout.lines.map(line => line.gstPercent));
  assert.deepEqual(result.rows.map(row => row.lineTax), checkout.lines.map(line => line.tax));
});
