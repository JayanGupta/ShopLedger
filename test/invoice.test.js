var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate };
}

function check(order, billed, printed, rows) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  function amounts(result) {
    return [result.subtotal, result.discount, result.tax, result.total];
  }
  assert.deepEqual(amounts(checkout), billed);
  assert.deepEqual(amounts(figures), printed);
  assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]), rows);
}

test('#1001 applies 5% and 12% HSN slabs', () => {
  check({ items: [item('1006', 100, 2), item('0405', 400, 1)], coupon: '' },
    [600, 0, 58, 658], [600, 0, 58, 658], [[5, 10], [12, 48]]);
});

test('#1002 applies SAVE10 before GST', () => {
  check({ items: [item('0902', 300, 2, 18)], coupon: 'SAVE10' },
    [600, 60, 97.2, 637.2], [600, 60, 97.2, 637.2], [[18, 97.2]]);
});

test('#1004 caps SAVE10 at ₹150', () => {
  check({ items: [item('0902', 140, 16)], coupon: 'SAVE10' },
    [2240, 150, 376.2, 2466.2], [2240, 150, 376.2, 2466.2], [[18, 376.2]]);
});

test('#1008 matches checkout at 18% without a coupon', () => {
  check({ items: [item('0902', 140, 2), item('0901', 120, 1)], coupon: '' },
    [400, 0, 72, 472], [400, 0, 72, 472], [[18, 50.4], [18, 21.6]]);
});

test('Mixed HSN lines share the capped discount before GST', () => {
  var order = { items: [item('0713', 560, 2), item('0405', 1120, 1)], coupon: 'SAVE10' };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  for (var key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(figures[key], checkout[key], key);
  }
  assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]),
    [[5, 52.25], [12, 125.4]]);
});
