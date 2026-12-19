const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 mixed 5% and 12%, no coupon',
    items: [
      { id: 1, name: 'Dal', price: 165, qty: 2, hsn: '0713' },
      { id: 2, name: 'Butter', price: 260, qty: 1, hsn: '0405' }
    ],
    coupon: '',
    invoice: { subtotal: 590, discount: 0, tax: 47.7, total: 637.7, rates: [5, 12], lineTax: [16.5, 31.2] },
    checkout: { subtotal: 590, discount: 0, tax: 47.7, total: 637.7, rates: [5, 12] }
  },
  {
    name: '#1002 SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { id: 2, name: 'Oil', price: 190, qty: 2, hsn: '1512' }
    ],
    coupon: 'SAVE10',
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5], lineTax: [28.8, 17.1] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5] }
  },
  {
    name: '#1004 SAVE10 with cap',
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 2, hsn: '1006' },
      { id: 2, name: 'Butter', price: 480, qty: 2, hsn: '0405' }
    ],
    coupon: 'SAVE10',
    invoice: { subtotal: 2240, discount: 150, tax: 167.2, total: 2257.2, rates: [5, 12], lineTax: [59.71, 107.49] },
    checkout: { subtotal: 2240, discount: 150, tax: 167.2, total: 2257.2, rates: [5, 12] }
  },
  {
    name: '#1008 all 18%, no coupon',
    items: [
      { id: 1, name: 'Tea', price: 140, qty: 2, hsn: '0902' },
      { id: 2, name: 'Coffee', price: 100, qty: 1, hsn: '0901' }
    ],
    coupon: '',
    invoice: { subtotal: 380, discount: 0, tax: 68.4, total: 448.4, rates: [18, 18], lineTax: [50.4, 18] },
    checkout: { subtotal: 380, discount: 0, tax: 68.4, total: 448.4, rates: [18, 18] }
  }
];

for (const example of cases) {
  test('CURRENT BEHAVIOUR: ' + example.name, () => {
    const order = { items: example.items, coupon: example.coupon };
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    for (const key of ['subtotal', 'discount', 'tax', 'total']) {
      assert.equal(actual[key], example.invoice[key], 'invoice ' + key);
      assert.equal(checkout[key], example.checkout[key], 'checkout ' + key);
    }
    assert.deepEqual(actual.rows.map(row => row.gstPercent), example.invoice.rates);
    assert.deepEqual(actual.rows.map(row => row.lineTax), example.invoice.lineTax);
    assert.deepEqual(checkout.lines.map(line => line.gstPercent), example.checkout.rates);
  });
}

test('Invoice matches checkout for capped SAVE10 and mixed GST slabs', () => {
  const example = cases[2];
  const checkout = pricing.computeTotals(example.items, example.coupon);
  const actual = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
  assert.deepEqual(
    { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, total: actual.total,
      cgst: actual.cgst, sgst: actual.sgst,
      rates: actual.rows.map(row => row.gstPercent), lineTax: actual.rows.map(row => row.lineTax) },
    { subtotal: 2240, discount: 150, tax: 167.2, total: 2257.2,
      cgst: 83.6, sgst: 83.6, rates: [5, 12], lineTax: [59.71, 107.49] }
  );
  assert.equal(actual.total, checkout.total);
});

test('Invoice matches checkout when items specify gstRate directly', () => {
  const items = [
    { id: 1, name: 'Custom 5%', price: 200, qty: 2, hsn: '9999', gstRate: 5 },
    { id: 2, name: 'Custom 12%', price: 100, qty: 1, hsn: '9999', gstRate: 0.12 }
  ];
  const checkout = pricing.computeTotals(items, 'FLAT50');
  const actual = invoice.computeInvoiceFigures({ items, coupon: 'FLAT50' });
  assert.equal(actual.subtotal, checkout.subtotal);
  assert.equal(actual.discount, checkout.discount);
  assert.equal(actual.tax, checkout.tax);
  assert.equal(actual.cgst, checkout.cgst);
  assert.equal(actual.sgst, checkout.sgst);
  assert.equal(actual.total, checkout.total);
  assert.deepEqual(actual.rows.map(r => r.gstPercent), [5, 12]);
});