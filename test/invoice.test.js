const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  [1001, '', [[640, 1, '1006'], [450, 1, '0405']], [1090, 0, 196.2, 1286.2], [1090, 0, 86, 1176]],
  [1002, 'SAVE10', [[640, 1, '1006'], [190, 2, '1512']], [1020, 120.36, 183.6, 1083.24], [1020, 102, 45.9, 963.9]],
  [1004, 'SAVE10', [[2240, 1, '0902']], [2240, 264.32, 403.2, 2378.88], [2240, 150, 376.2, 2466.2]],
  [1008, '', [[500, 1, '0902']], [500, 0, 90, 590], [500, 0, 90, 590]]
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

for (const [id, coupon, lines, billedInvoice, checkout] of cases) {
  test('CURRENT BEHAVIOUR: invoice #' + id, () => {
    const order = makeOrder(id, coupon, lines);
    assert.deepEqual(figures(invoice.computeInvoiceFigures(order)), billedInvoice);
    assert.deepEqual(figures(pricing.computeTotals(order.items, coupon)), checkout);
  });
}
