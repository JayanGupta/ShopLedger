const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// The workshop's mixed-rate example differs from the supplied #1001 order.
// Keep both cases. Expected figures are subtotal, discount, GST and total.
const cases = [
  ['1001 (workshop)', '', [[640, 1, '1006'], [450, 1, '0405']], [1090, 0, 86, 1176]],
  [1001, '', [[140, 2, '0902'], [165, 2, '0713']], [610, 0, 66.9, 676.9]],
  [1002, 'SAVE10', [[640, 1, '1006'], [190, 2, '1512']], [1020, 102, 45.9, 963.9]],
  [1004, 'SAVE10', [[1120, 2, '1508']], [2240, 150, 104.5, 2194.5]],
  [1008, '', [[140, 1, '0902'], [180, 2, '2106']], [500, 0, 90, 590]]
];

function figures(result) {
  return [result.subtotal, result.discount, result.tax, result.total];
}

function makeOrder(id, coupon, lines) {
  return {
    id,
    coupon,
    items: lines.map(([price, qty, hsn], index) => ({
      id: index + 1, name: 'Item ' + (index + 1), price, qty, hsn
    }))
  };
}

for (const [id, coupon, lines, checkout] of cases) {
  test('CURRENT BEHAVIOUR: invoice #' + id, () => {
    const order = makeOrder(id, coupon, lines);
    assert.deepEqual(figures(invoice.computeInvoiceFigures(order)), checkout);
    assert.deepEqual(figures(pricing.computeTotals(order.items, coupon)), checkout);
  });
}

test('invoice uses checkout rates, line GST and totals', () => {
  for (const [id, coupon, lines, checkout] of cases) {
    const order = makeOrder(id, coupon, lines);
    order.total = checkout[3];
    const priced = pricing.computeTotals(order.items, coupon);
    const result = invoice.computeInvoiceFigures(order);
    assert.deepEqual(figures(result), checkout, 'Order #' + id);
    assert.deepEqual(result.rows.map(row => [row.gstPercent, row.lineTax]),
      priced.lines.map(line => [line.gstPercent, line.tax]));
    assert.deepEqual([result.cgst, result.sgst], [priced.cgst, priced.sgst]);
    assert.doesNotMatch(invoice.render(order), /Reconciliation Notice/);
  }
});

test('explicit GST rates override HSN, including zero and decimal rates', () => {
  const items = [0, 0.05, 12].map(gstRate => ({ price: 100, qty: 1, hsn: '0902', gstRate }));
  const invoiceFigures = invoice.computeInvoiceFigures({ items });
  assert.deepEqual(invoiceFigures.rows.map(row => row.lineTax), [0, 5, 12]);
  assert.deepEqual(figures(invoiceFigures), figures(pricing.computeTotals(items, '')));
});
