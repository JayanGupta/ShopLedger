const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Synthetic order snapshots. Most lines omit gstRate, as saved order lines do.
const cases = [
  {
    id: 1001,
    coupon: '',
    items: [
      { id: 1, name: 'Rice', price: 1000, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 500, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 1500, discount: 0, tax: 110, cgst: 55, sgst: 55, total: 1610 },
    rows: [[5, 50], [12, 60]],
    checkout: { subtotal: 1500, discount: 0, tax: 110, total: 1610 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { id: 4, name: 'Oil', price: 190, qty: 2, hsn: '1512' }
    ],
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    rows: [[5, 28.8], [5, 17.1]],
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 1600, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 640, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 2240, discount: 150, tax: 146.3, cgst: 73.15, sgst: 73.15, total: 2236.3 },
    rows: [[5, 74.64], [12, 71.66]],
    checkout: { subtotal: 2240, discount: 150, tax: 146.3, total: 2236.3 }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { id: 8, name: 'Tea', price: 250, qty: 2, hsn: '0902', gstRate: 18 },
      { id: 9, name: 'Coffee', price: 300, qty: 1, hsn: '0901' }
    ],
    invoice: { subtotal: 800, discount: 0, tax: 144, cgst: 72, sgst: 72, total: 944 },
    rows: [[18, 90], [18, 54]],
    checkout: { subtotal: 800, discount: 0, tax: 144, total: 944 }
  }
];

for (const fixture of cases) {
  test(`CURRENT BEHAVIOUR: order #${fixture.id} invoice figures`, () => {
    const order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const { rows, ...figures } = actual;
    const { subtotal, discount, tax, total } = checkout;

    assert.deepEqual(figures, fixture.invoice);
    assert.deepEqual(rows.map(row => [row.gstPercent, row.lineTax]), fixture.rows);
    assert.deepEqual({ subtotal, discount, tax, total }, fixture.checkout);
  });
}

test('Invoice matches checkout for capped SAVE10 across mixed GST slabs', () => {
  const { items, coupon } = cases[2];
  const checkout = pricing.computeTotals(items, coupon);
  const actual = invoice.computeInvoiceFigures({ items, coupon });

  assert.equal(checkout.discount, 150);
  assert.deepEqual(
    { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax,
      cgst: actual.cgst, sgst: actual.sgst, total: actual.total },
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax,
      cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total }
  );
  assert.deepEqual(
    actual.rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax])
  );
});
