const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  ['mixed 5% and 12%', [[100, 1, '1006'], [100, 1, '0405']], '', 217],
  ['#1002 SAVE10', [[640, 1, '1006'], [190, 2, '1512']], 'SAVE10', 963.90],
  ['#1004 capped SAVE10', [[1120, 2, '1508']], 'SAVE10', 2194.50],
  ['#1008 all 18%', [[140, 1, '0902'], [180, 2, '2106']], '', 590]
];

for (const [name, lines, coupon, billed] of cases) {
  test('invoice matches checkout: ' + name, () => {
    const items = lines.map(([price, qty, hsn]) => ({ name: 'Item', sku: 'S', price, qty, hsn }));
    const checkout = pricing.computeTotals(items, coupon);
    const printed = invoice.computeInvoiceFigures({ items, coupon });
    assert.equal(checkout.total, billed);
    for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(printed[key], checkout[key], key);
    }
    assert.deepEqual(printed.rows.map(r => [r.gstPercent, r.lineTax, r.line]),
      checkout.lines.map(line => [line.gstPercent, line.tax, line.gross]));
  });
}
