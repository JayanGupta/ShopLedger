var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Checkout saves HSN without an explicit GST override.
function item(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate };
}

function checkOrder(id, items, coupon, expected, expectedLines, billed) {
  var result = invoice.computeInvoiceFigures({ id, items, coupon });
  var checkout = pricing.computeTotals(items, coupon);
  assert.deepEqual([result.subtotal, result.discount, result.tax, result.total], expected);
  assert.deepEqual(result.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), expectedLines);
  assert.equal(checkout.total, billed);
}

test('#1001 applies 5% and 12% HSN slabs', function () {
  checkOrder(1001, [item('1006', 100, 2), item('0405', 300, 1)], '',
    [500, 0, 46, 546], [[5, 10], [12, 36]], 546);
});

test('#1002 applies SAVE10 before GST', function () {
  checkOrder(1002, [item('1006', 640, 1), item('1512', 190, 2)], 'SAVE10',
    [1020, 102, 45.9, 963.9], [[5, 28.8], [5, 17.1]], 963.9);
});

test('#1004 caps SAVE10 at Rs 150', function () {
  checkOrder(1004, [item('0713', 280, 4), item('0405', 560, 2)], 'SAVE10',
    [2240, 150, 177.65, 2267.65], [[5, 52.25], [12, 125.4]], 2267.65);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', function () {
  checkOrder(1008, [item('0902', 140, 2), item('0901', 220, 1)], '',
    [500, 0, 90, 590], [[18, 50.4], [18, 39.6]], 590);
});

test('Capped SAVE10 matches checkout totals, GST split and line taxes', function () {
  var items = [item('0713', 280, 4), item('0405', 560, 2)];
  var checkout = pricing.computeTotals(items, 'SAVE10');
  var result = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(result[key], checkout[key], key);
  });
  result.rows.forEach(function (row, i) {
    assert.equal(row.gstPercent, checkout.lines[i].gstPercent);
    assert.equal(row.lineTax, checkout.lines[i].tax);
  });
});
