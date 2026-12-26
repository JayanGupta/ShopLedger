'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(hsn, price, qty = 1) {
  return { id: Number(hsn), sku: 'SKU-' + hsn, name: 'Item ' + hsn, price, qty, hsn };
}

function summary({ subtotal, discount, tax, total }) {
  return [subtotal, discount, tax, total];
}

const examples = [
  ['#1001 mixed slabs', [item('1006', 100), item('0405', 100)], '',
    [200, 0, 17, 217], [200, 0, 36, 236]],
  ['#1002 SAVE10', [item('0713', 340, 3)], 'SAVE10',
    [1020, 102, 45.9, 963.9], [1020, 120.36, 183.6, 1083.24]],
  ['#1004 SAVE10 cap', [item('1006', 560, 4)], 'SAVE10',
    [2240, 150, 104.5, 2194.5], [2240, 264.32, 403.2, 2378.88]],
  ['#1008 standard slab', [item('0902', 100)], '',
    [100, 0, 18, 118], [100, 0, 18, 118]]
];

for (const [name, items, coupon, expected, original] of examples) {
  test('CURRENT BEHAVIOUR: ' + name, () => {
    const checkout = pricing.computeTotals(items, coupon);
    const figures = invoice.computeInvoiceFigures({ items, coupon });
    assert.deepEqual(summary(checkout), expected);
    assert.deepEqual(summary(figures), original);
    assert.deepEqual(figures.rows.map(row => row.gstPercent), items.map(() => 18));
  });
}

test('Regression: mixed slabs, odd paise and capped discounts match checkout', () => {
  const items = [item('1006', 1100.1), item('0405', 575, 2), item('0902', 45)];
  for (const coupon of ['SAVE10', ' flat50 ', 'WHOLESALE15', 'DIWALI20', '']) {
    const expected = pricing.computeTotals(items, coupon);
    const actual = invoice.computeInvoiceFigures({ items, coupon });
    assert.deepEqual(summary(actual), summary(expected));
    assert.equal(actual.cgst, expected.cgst);
    assert.equal(actual.sgst, expected.sgst);
    assert.deepEqual(actual.rows, expected.lines.map((line, i) => ({
      name: items[i].name, sku: items[i].sku, hsn: items[i].hsn,
      qty: items[i].qty, price: items[i].price, gstPercent: line.gstPercent,
      line: line.gross, lineTax: line.tax
    })));
  }
});
