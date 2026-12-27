const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    id: 1001,
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
    ],
    coupon: '',
    invoice: { subtotal: 1090, discount: 0, tax: 86, total: 1176, rates: [5, 12], lineTax: [32, 54] },
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    id: 1002,
    items: [{ name: 'Rice', price: 1000, qty: 1, hsn: '1006' }],
    coupon: 'SAVE10',
    invoice: { subtotal: 1000, discount: 100, tax: 45, total: 945, rates: [5], lineTax: [45] },
    checkout: { subtotal: 1000, discount: 100, tax: 45, total: 945 }
  },
  {
    id: 1004,
    items: [{ name: 'Ghee', price: 2240, qty: 1, hsn: '0405' }],
    coupon: 'SAVE10',
    invoice: { subtotal: 2240, discount: 150, tax: 250.8, total: 2340.8, rates: [12], lineTax: [250.8] },
    checkout: { subtotal: 2240, discount: 150, tax: 250.8, total: 2340.8 }
  },
  {
    id: 1008,
    items: [
      { name: 'Tea', price: 500, qty: 1, hsn: '0902' },
      { name: 'Coffee', price: 500, qty: 1, hsn: '0901' }
    ],
    coupon: '',
    invoice: { subtotal: 1000, discount: 0, tax: 180, total: 1180, rates: [18, 18], lineTax: [90, 90] },
    checkout: { subtotal: 1000, discount: 0, tax: 180, total: 1180 }
  }
];

for (const fixture of cases) {
  test('CURRENT BEHAVIOUR: invoice for order #' + fixture.id, () => {
    const actual = invoice.computeInvoiceFigures(fixture);
    const checkout = pricing.computeTotals(fixture.items, fixture.coupon);
    for (const key of ['subtotal', 'discount', 'tax', 'total']) {
      assert.equal(actual[key], fixture.invoice[key]);
      assert.equal(checkout[key], fixture.checkout[key]);
    }
    assert.deepEqual(actual.rows.map(row => row.gstPercent), fixture.invoice.rates);
    assert.deepEqual(actual.rows.map(row => row.lineTax), fixture.invoice.lineTax);
  });
}

test('Invoice matches checkout slabs and capped discount', () => {
  const order = {
    items: [
      { name: 'Rice', price: 1120, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' }
    ],
    coupon: 'SAVE10'
  };
  const actual = invoice.computeInvoiceFigures(order);
  const expected = pricing.computeTotals(order.items, order.coupon);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(actual[key], expected[key], key);
  }
  assert.deepEqual(actual.rows.map(row => row.gstPercent), expected.lines.map(line => line.gstPercent));
  assert.deepEqual(actual.rows.map(row => row.lineTax), expected.lines.map(line => line.tax));
});
