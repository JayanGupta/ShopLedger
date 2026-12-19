var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Synthetic order lines. An absent gstRate leaves slab selection to the HSN.
function item(hsn, price, qty, gstRate) {
  return { name: 'Product ' + hsn, sku: 'SKU-' + hsn, hsn, price, qty, gstRate };
}

function compare(items, coupon, expected, printed, rates) {
  var checkout = pricing.computeTotals(items, coupon);
  var bill = invoice.computeInvoiceFigures({ items, coupon });
  function amounts(result) {
    return [result.subtotal, result.discount, result.tax, result.total];
  }
  assert.deepEqual(amounts(checkout), expected);
  assert.deepEqual(amounts(bill), printed);
  assert.deepEqual(bill.rows.map(row => row.gstPercent), rates);
}

test('#1001 model prints 5% and 12% HSN slabs', function () {
  compare([item('1006', 100, 2), item('0405', 300, 1)], '',
    [500, 0, 46, 546], [500, 0, 46, 546], [5, 12]);
});

test('#1002 model applies SAVE10 before GST', function () {
  compare([item('1006', 510, 2)], 'SAVE10',
    [1020, 102, 45.90, 963.90], [1020, 102, 45.90, 963.90], [5]);
});

test('#1004 model caps SAVE10 at 150 before GST', function () {
  compare([item('0405', 560, 4)], 'SAVE10',
    [2240, 150, 250.80, 2340.80], [2240, 150, 250.80, 2340.80], [12]);
});

test('CURRENT BEHAVIOUR: #1008 model matches at 18% without a coupon', function () {
  compare([item('0902', 140, 2), item('0901', 120, 1, 18)], '',
    [400, 0, 72, 472], [400, 0, 72, 472], [18, 18]);
});

test('invoice matches checkout for mixed HSN rates, SAVE10 and paise rounding', function () {
  var items = [item('1006', 50.05, 2), item('0405', 200.20, 1), item('0902', 300.30, 1)];
  var coupon = 'SAVE10';
  var checkout = pricing.computeTotals(items, coupon);
  var bill = invoice.computeInvoiceFigures({ items, coupon });
  assert.deepEqual([checkout.subtotal, checkout.discount, checkout.tax, checkout.total],
    [600.60, 60.06, 74.77, 615.31]);
  assert.deepEqual([checkout.cgst, checkout.sgst], [37.39, 37.38]);
  assert.deepEqual(bill.rows.map(row => [row.gstPercent, row.lineTax]),
    [[5, 4.50], [12, 21.62], [18, 48.65]]);
  for (var key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(bill[key], checkout[key], key);
  }
});
