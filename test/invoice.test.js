const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 165, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 805, discount: 0, tax: 51.8, cgst: 25.9, sgst: 25.9, total: 856.8, rates: [5, 12], lineTax: [32, 19.8] },
    checkout: { discount: 0, tax: 51.8, total: 856.8 }
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Oil', price: 190, qty: 2, hsn: '1512' }
    ],
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5], lineTax: [28.8, 17.1] },
    checkout: { discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }],
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5], lineTax: [104.5] },
    checkout: { discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1008, coupon: '',
    items: [
      { name: 'Tea', price: 140, qty: 1, hsn: '0902' },
      { name: 'Sherbet', price: 180, qty: 2, hsn: '2106' }
    ],
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18, 18], lineTax: [25.2, 64.8] },
    checkout: { discount: 0, tax: 90, total: 590 }
  }
];

for (const order of cases) {
  test('CURRENT BEHAVIOUR: invoice figures for order #' + order.id, () => {
    const figures = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const { rates, lineTax, ...expected } = order.invoice;
    const { rows, ...totals } = figures;
    assert.deepEqual(totals, expected);
    assert.deepEqual(rows.map(row => row.gstPercent), rates);
    assert.deepEqual(rows.map(row => row.lineTax), lineTax);
    assert.deepEqual(
      { discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      order.checkout
    );
  });
}
test('Invoice matches checkout for mixed slabs and a capped coupon', () => {
  const items = [
    { name: 'Rice', price: 640, qty: 3, hsn: '1006' },
    { name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
  ];
  const checkout = pricing.computeTotals(items, 'SAVE10');
  const figures = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  assert.equal(figures.subtotal, checkout.subtotal);
  assert.equal(figures.discount, 150);
  assert.equal(figures.discount, checkout.discount);
  assert.equal(figures.tax, checkout.tax);
  assert.equal(figures.cgst, checkout.cgst);
  assert.equal(figures.sgst, checkout.sgst);
  assert.equal(figures.total, checkout.total);
  assert.deepEqual(figures.rows.map(row => row.gstPercent), [5, 12]);
  assert.deepEqual(figures.rows.map(row => row.lineTax), checkout.lines.map(line => line.tax));
});