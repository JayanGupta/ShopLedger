var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate };
}

function check(items, coupon, billed, printed, rows) {
  var checkout = pricing.computeTotals(items, coupon);
  var figures = invoice.computeInvoiceFigures({ items, coupon });
  function amounts(result) {
    return [result.subtotal, result.discount, result.tax, result.total];
  }
  assert.deepEqual(amounts(checkout), billed);
  assert.deepEqual(amounts(figures), printed);
  assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]), rows);
}

test('Mixed items respect 5% and 12% HSN slabs', () => {
  check([item('1006', 100, 2), item('0405', 300, 1)], '',
    [500, 0, 46, 546], [500, 0, 46, 546], [[5, 10], [12, 36]]);
});

test('#1002 discounts before GST', () => {
  check([item('1006', 640, 1), item('1512', 190, 2)], 'SAVE10',
    [1020, 102, 45.9, 963.9], [1020, 102, 45.9, 963.9], [[5, 28.8], [5, 17.1]]);
});

test('#1004 caps SAVE10 at 150 on 5% groundnut oil', () => {
  check([item('1508', 1120, 2)], 'SAVE10',
    [2240, 150, 104.5, 2194.5], [2240, 150, 104.5, 2194.5], [[5, 104.5]]);
});

test('SAVE10 cap also applies to 18% tea', () => {
  check([item('0902', 1120, 2, 18)], 'SAVE10',
    [2240, 150, 376.2, 2466.2], [2240, 150, 376.2, 2466.2], [[18, 376.2]]);
});

test('An undiscounted order matches at 18% without coupons', () => {
  check([item('0902', 140, 2), item('0901', 120, 1, 18)], '',
    [400, 0, 72, 472], [400, 0, 72, 472], [[18, 50.4], [18, 21.6]]);
});

test('invoice matches checkout for mixed slabs with capped SAVE10', () => {
  var items = [item('1006', 560, 2), item('0405', 1120, 1)];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var printed = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  for (var key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], billed[key], key);
  }
  assert.deepEqual(printed.rows.map(row => [row.line, row.gstPercent, row.lineTax]),
    [[1120, 5, 52.25], [1120, 12, 125.4]]);
});
