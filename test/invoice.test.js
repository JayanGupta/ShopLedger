var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(price, qty, hsn) {
  return { price: price, qty: qty, hsn: hsn, gstRate: undefined };
}

function figures(result) {
  return [result.subtotal, result.discount, result.tax, result.total, result.cgst, result.sgst];
}

function check(id, items, coupon, billed, printed, rows) {
  test('CURRENT BEHAVIOUR: invoice #' + id, function () {
    var checkout = pricing.computeTotals(items, coupon);
    var bill = invoice.computeInvoiceFigures({ id: id, items: items, coupon: coupon });
    assert.deepEqual(figures(checkout), billed);
    assert.deepEqual(figures(bill), printed);
    assert.deepEqual(bill.rows.map(r => [r.gstPercent, r.lineTax]), rows);
  });
}

check(1001, [item(90, 1, '1006'), item(520, 1, '0405')], '',
  [610, 0, 66.9, 676.9, 33.45, 33.45],
  [610, 0, 66.9, 676.9, 33.45, 33.45], [[5, 4.5], [12, 62.4]]);
check(1002, [item(510, 2, '1006')], 'SAVE10',
  [1020, 102, 45.9, 963.9, 22.95, 22.95],
  [1020, 102, 45.9, 963.9, 22.95, 22.95], [[5, 45.9]]);
check(1004, [item(1120, 2, '1508')], 'SAVE10',
  [2240, 150, 104.5, 2194.5, 52.25, 52.25],
  [2240, 150, 104.5, 2194.5, 52.25, 52.25], [[5, 104.5]]);
check(1008, [item(250, 2, '0902')], '',
  [500, 0, 90, 590, 45, 45],
  [500, 0, 90, 590, 45, 45], [[18, 90]]);

test('regression: mixed slabs after capped discount match checkout', function () {
  var items = [item(1120, 2, '1508'), item(520, 1, '0405')];
  var bill = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });
  var checkout = pricing.computeTotals(items, 'SAVE10');
  assert.deepEqual(figures(bill), figures(checkout));
  assert.deepEqual(bill.rows.map(r => r.lineTax), checkout.lines.map(l => l.tax));
});
