var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(name, hsn, price, qty, gstRate) {
  return { name, hsn, price, qty, gstRate };
}

var mixed = [item('Rice', '1006', 100, 2), item('Ghee', '0405', 300, 1)];
var bulk = [item('Rice', '1006', 112, 10), item('Ghee', '0405', 560, 2)];
var tea = [item('Tea', '0902', 140, 2), item('Tea box', '0902', 500, 1, 18)];

function check(items, coupon, billed, printed, rows) {
  var checkout = pricing.computeTotals(items, coupon);
  var figures = invoice.computeInvoiceFigures({ items, coupon });
  function amounts(result) {
    return [result.subtotal, result.discount, result.tax, result.total];
  }
  assert.deepEqual(amounts(checkout), billed);
  assert.deepEqual(amounts(figures), printed);
  assert.deepEqual(figures.rows.map(r => [r.gstPercent, r.lineTax]), rows);
}

test('#1001 applies 5% and 12% HSN slabs', function () {
  check(mixed, '', [500, 0, 46, 546], [500, 0, 46, 546], [[5, 10], [12, 36]]);
});

test('#1002 applies SAVE10 before GST', function () {
  check(mixed, 'SAVE10', [500, 50, 41.4, 491.4], [500, 50, 41.4, 491.4], [[5, 9], [12, 32.4]]);
});

test('#1004 caps SAVE10 at 150 on 2240', function () {
  check(bulk, 'SAVE10', [2240, 150, 177.65, 2267.65], [2240, 150, 177.65, 2267.65],
    [[5, 52.25], [12, 125.4]]);
});

test('#1008 all 18% without coupon', function () {
  check(tea, '', [780, 0, 140.4, 920.4], [780, 0, 140.4, 920.4], [[18, 50.4], [18, 90]]);
});

test('invoice matches checkout rows and GST split after capped discount', function () {
  var order = { items: bulk, coupon: 'SAVE10' };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  for (var key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(figures[key], checkout[key], key);
  }
  assert.deepEqual(figures.rows.map(r => [r.line, r.gstPercent, r.lineTax]),
    checkout.lines.map(l => [l.gross, l.gstPercent, l.tax]));
});
