const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout order lines carry HSN codes and normally omit gstRate.
const cases = [
  {
    name: '#1001 mixed 5% and 12%, no coupon',
    order: { coupon: '', items: [
      { price: 640, qty: 1, hsn: '1006' },
      { price: 450, qty: 2, hsn: '0405' }
    ] },
    current: { subtotal: 1540, discount: 0, tax: 140, total: 1680, rates: [5, 12], lineTax: [32, 108] },
    checkout: { subtotal: 1540, discount: 0, tax: 140, total: 1680, rates: [5, 12], lineTax: [32, 108] }
  },
  {
    name: '#1002 SAVE10',
    order: { coupon: 'SAVE10', items: [
      { price: 640, qty: 1, hsn: '1006' },
      { price: 190, qty: 2, hsn: '1512' }
    ] },
    current: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5], lineTax: [28.8, 17.1] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5], lineTax: [28.8, 17.1] }
  },
  {
    name: '#1004 SAVE10 on 2240',
    order: { coupon: 'SAVE10', items: [
      { price: 1120, qty: 2, hsn: '1508' }
    ] },
    current: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5], lineTax: [104.5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5], lineTax: [104.5] }
  },
  {
    name: '#1008 all 18%, no coupon',
    order: { coupon: '', items: [
      { price: 140, qty: 1, hsn: '0902' },
      { price: 180, qty: 2, hsn: '2106' }
    ] },
    current: { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18, 18], lineTax: [25.2, 64.8] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18, 18], lineTax: [25.2, 64.8] }
  }
];

for (const entry of cases) {
  test(`CURRENT BEHAVIOUR: ${entry.name}`, () => {
    const actual = invoice.computeInvoiceFigures(entry.order);
    const billed = pricing.computeTotals(entry.order.items, entry.order.coupon);
    assert.deepEqual({
      subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, total: actual.total,
      rates: actual.rows.map(row => row.gstPercent), lineTax: actual.rows.map(row => row.lineTax)
    }, entry.current);
    assert.deepEqual({
      subtotal: billed.subtotal, discount: billed.discount, tax: billed.tax, total: billed.total,
      rates: billed.lines.map(line => line.gstPercent), lineTax: billed.lines.map(line => line.tax)
    }, entry.checkout);
  });
}

test('Invoice matches checkout totals and per-line GST', () => {
  for (const { name, order } of cases) {
    const actual = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);
    for (const field of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(actual[field], billed[field], `${name}: ${field}`);
    }
    assert.deepEqual(actual.rows.map(row => [row.gstPercent, row.lineTax]),
      billed.lines.map(line => [line.gstPercent, line.tax]), `${name}: line GST`);
  }
});
