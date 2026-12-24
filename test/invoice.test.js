const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved lines normally omit gstRate so HSN determines the slab.
function line(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate };
}

const cases = [
  [1001, '', [line('1006', 100, 2), line('0405', 300, 1)],
    [500, 0, 46, 546], [[5, 10], [12, 36]]],
  [1002, 'SAVE10', [line('1006', 640, 1), line('1512', 190, 2)],
    [1020, 102, 45.90, 963.90], [[5, 28.80], [5, 17.10]]],
  [1004, 'SAVE10', [line('1508', 1120, 2)],
    [2240, 150, 104.50, 2194.50], [[5, 104.50]]],
  [1008, '', [line('0902', 140, 1), line('2106', 180, 2)],
    [500, 0, 90, 590], [[18, 25.20], [18, 64.80]]]
];

for (const [id, coupon, items, expected, rows] of cases) {
  test('CURRENT BEHAVIOUR: invoice #' + id, () => {
    const bill = pricing.computeTotals(items, coupon);
    const printed = invoice.computeInvoiceFigures({ id, items, coupon });
    for (const result of [printed, bill]) {
      assert.deepEqual([result.subtotal, result.discount, result.tax, result.total], expected);
    }
    assert.deepEqual(printed.rows.map(r => [r.gstPercent, r.lineTax]), rows);
    assert.deepEqual([printed.cgst, printed.sgst], [bill.cgst, bill.sgst]);
  });
}

test('mixed discounted lines match checkout including the GST split', () => {
  const items = [line('1006', 640, 1), line('0405', 450, 4)];
  const coupon = 'SAVE10';
  const bill = pricing.computeTotals(items, coupon);
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], bill[key], key);
  }
  assert.deepEqual(printed.rows.map(r => [r.gstPercent, r.lineTax]),
    bill.lines.map(r => [r.gstPercent, r.tax]));
});
