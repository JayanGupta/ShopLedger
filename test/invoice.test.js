const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    id: 1001, coupon: '',
    items: [
      { id: 1, price: 640, qty: 1, hsn: '1006' },
      { id: 2, price: 450, qty: 1, hsn: '0405' }
    ],
    invoice: [1090, 0, 86, 1176, [5, 12]],
    checkout: [1090, 0, 86, 1176, [5, 12]]
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [{ id: 3, price: 1000, qty: 1, hsn: '1006' }],
    invoice: [1000, 100, 45, 945, [5]],
    checkout: [1000, 100, 45, 945, [5]]
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [{ id: 4, price: 1120, qty: 2, hsn: '0405' }],
    invoice: [2240, 150, 250.8, 2340.8, [12]],
    checkout: [2240, 150, 250.8, 2340.8, [12]]
  },
  {
    id: 1008, coupon: '',
    items: [
      { id: 5, price: 600, qty: 1, hsn: '0902' },
      { id: 6, price: 400, qty: 1, hsn: '0901' }
    ],
    invoice: [1000, 0, 180, 1180, [18, 18]],
    checkout: [1000, 0, 180, 1180, [18, 18]]
  }
];

for (const fixture of cases) {
  test('CURRENT BEHAVIOUR: order #' + fixture.id + ' invoice and checkout', () => {
    const order = { id: fixture.id, coupon: fixture.coupon, items: fixture.items };
    const printed = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(
      [printed.subtotal, printed.discount, printed.tax, printed.total,
        printed.rows.map(row => row.gstPercent)],
      fixture.invoice
    );
    assert.deepEqual(
      [billed.subtotal, billed.discount, billed.tax, billed.total,
        billed.lines.map(line => line.gstPercent)],
      fixture.checkout
    );
  });
}
test('Invoice matches checkout for capped SAVE10 and HSN GST', () => {
  const order = { id: 1004, coupon: 'SAVE10', items: cases[2].items };
  const printed = invoice.computeInvoiceFigures(order);
  const billed = pricing.computeTotals(order.items, order.coupon);
  assert.deepEqual(
    [printed.subtotal, printed.discount, printed.tax, printed.cgst, printed.sgst,
      printed.total, printed.rows.map(row => [row.gstPercent, row.lineTax])],
    [billed.subtotal, billed.discount, billed.tax, billed.cgst, billed.sgst,
      billed.total, billed.lines.map(line => [line.gstPercent, line.tax])]
  );
});