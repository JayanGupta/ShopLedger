var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(hsn, price, qty, gstRate) {
  return { name: 'Product ' + hsn, hsn, price, qty, gstRate };
}

function check(order, expected, rates, taxes) {
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.equal(printed.subtotal, billed.subtotal);
  assert.deepEqual([printed.discount, printed.tax, printed.total], expected);
  assert.deepEqual(printed.rows.map(row => row.gstPercent), rates);
  assert.deepEqual(printed.rows.map(row => row.lineTax), taxes);
}

test('#1001 prints 5% and 12% HSN slabs', function () {
  check({ items: [item('1006', 200, 2), item('0405', 100, 1)], coupon: '' },
    [0, 32, 532], [5, 12], [20, 12]);
});

test('#1002 applies SAVE10 before GST', function () {
  check({ items: [item('1006', 640, 1), item('1512', 190, 2)], coupon: 'SAVE10' },
    [102, 45.9, 963.9], [5, 5], [28.8, 17.1]);
});

test('#1004 caps SAVE10 at 150 before GST', function () {
  check({ items: [item('0902', 560, 4)], coupon: 'SAVE10' },
    [150, 376.2, 2466.2], [18], [376.2]);
});

test('CURRENT BEHAVIOUR: #1008 matches 18% without a coupon', function () {
  check({ items: [item('0901', 100, 2, 18), item('0902', 150, 1)], coupon: '' },
    [0, 63, 413], [18, 18], [36, 27]);
});
test('invoice matches checkout for mixed slabs with capped SAVE10', function () {
  var order = { items: [item('1006', 560, 2), item('0405', 1120, 1)], coupon: 'SAVE10' };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(printed[key], billed[key], key);
  });
  assert.equal(printed.discount, 150);
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]),
    [[5, 52.25], [12, 125.4]]);
});
