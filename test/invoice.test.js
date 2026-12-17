var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate };
}

var mixed = [item('1006', 100, 2), item('0405', 300, 1)];
var bulk = [item('0902', 560, 4)];

function check(items, coupon, billed, expected, rates, taxes) {
  var checkout = pricing.computeTotals(items, coupon);
  var result = invoice.computeInvoiceFigures({ items, coupon });
  assert.equal(checkout.total, billed);
  assert.deepEqual([result.subtotal, result.discount, result.tax, result.total], expected);
  assert.deepEqual(result.rows.map(row => row.gstPercent), rates);
  assert.deepEqual(result.rows.map(row => row.lineTax), taxes);
}

test('#1001 uses mixed HSN slabs', function () {
  check(mixed, '', 546, [500, 0, 46, 546], [5, 12], [10, 36]);
});

test('#1002 applies SAVE10 before GST', function () {
  check([item('0902', 500, 2)], 'SAVE10', 1062, [1000, 100, 162, 1062], [18], [162]);
});

test('#1004 respects SAVE10 cap', function () {
  check(bulk, 'SAVE10', 2466.2, [2240, 150, 376.2, 2466.2], [18], [376.2]);
});

test('#1008 matches 18% checkout without coupon', function () {
  check([item('0902', 100, 2), item('0901', 300, 1, 18)], '',
    590, [500, 0, 90, 590], [18, 18], [36, 54]);
});

test('mixed slabs and capped SAVE10 match checkout line by line', function () {
  var items = [item('1006', 560, 2), item('0405', 560, 2)];
  var checkout = pricing.computeTotals(items, 'SAVE10');
  var result = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  assert.equal(checkout.discount, 150);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(result[key], checkout[key], key);
  });
  assert.deepEqual(result.rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax]));
});
