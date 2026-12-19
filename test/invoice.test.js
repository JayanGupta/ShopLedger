const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const rice = { name: 'Rice', sku: 'R', price: 640, qty: 1, hsn: '1006' };
const ghee = { name: 'Ghee', sku: 'G', price: 450, qty: 1, hsn: '0405' };
const oil = { name: 'Oil', sku: 'O', price: 1120, qty: 2, hsn: '1508' };
const tea = { name: 'Tea', sku: 'T', price: 140, qty: 1, hsn: '0902' };
const coffee = { name: 'Coffee', sku: 'C', price: 310, qty: 1, hsn: '0901' };

// Stored order lines carry HSN but usually omit gstRate.
const cases = [
  { id: 1001, items: [rice, ghee], coupon: '', expected: [1090, 0, 86, 43, 43, 1176], checkout: [1090, 0, 86, 1176], rates: [5, 12] },
  { id: 1002, items: [rice, ghee], coupon: 'SAVE10', expected: [1090, 109, 77.4, 38.7, 38.7, 1058.4], checkout: [1090, 109, 77.4, 1058.4], rates: [5, 12] },
  { id: 1004, items: [oil], coupon: 'SAVE10', expected: [2240, 150, 104.5, 52.25, 52.25, 2194.5], checkout: [2240, 150, 104.5, 2194.5], rates: [5] },
  { id: 1008, items: [tea, coffee], coupon: '', expected: [450, 0, 81, 40.5, 40.5, 531], checkout: [450, 0, 81, 531], rates: [18, 18] }
];

for (const c of cases) {
  test('CURRENT BEHAVIOUR: order #' + c.id, () => {
    const order = { id: c.id, items: c.items, coupon: c.coupon };
    const inv = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual([inv.subtotal, inv.discount, inv.tax, inv.cgst, inv.sgst, inv.total], c.expected);
    assert.deepEqual(inv.rows.map(row => row.gstPercent), c.rates);
    assert.deepEqual([billed.subtotal, billed.discount, billed.tax, billed.total], c.checkout);
  });
}
test('invoice matches checkout for mixed GST and capped SAVE10', () => {
  for (const order of [
    { items: [rice, ghee], coupon: '' },
    { items: [rice, ghee], coupon: 'SAVE10' },
    { items: [oil], coupon: 'SAVE10' },
    { items: [tea, coffee], coupon: '' }
  ]) {
    const inv = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(
      [inv.subtotal, inv.discount, inv.tax, inv.cgst, inv.sgst, inv.total],
      [billed.subtotal, billed.discount, billed.tax, billed.cgst, billed.sgst, billed.total]
    );
    assert.deepEqual(inv.rows.map(row => [row.gstPercent, row.lineTax]),
      billed.lines.map(line => [line.gstPercent, line.tax]));
  }
});