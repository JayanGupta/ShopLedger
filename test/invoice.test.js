var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Checkout normally saves HSN without a gstRate override.
function item(hsn, price, qty, gstRate) {
  return { hsn: hsn, price: price, qty: qty, gstRate: gstRate };
}

function check(order, billed, printed, rows) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);

  function amounts(result) {
    return [result.subtotal, result.discount, result.tax, result.total];
  }

  assert.deepEqual(amounts(checkout), billed);
  assert.deepEqual(amounts(figures), printed);
  assert.deepEqual(figures.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), rows);
}

test('#1001 applies 5% and 12% by HSN', function () {
  check({ items: [item('1006', 200, 1), item('0405', 100, 2)], coupon: '' },
    [400, 0, 34, 434], [400, 0, 34, 434], [[5, 10], [12, 24]]);
});

test('#1002 applies SAVE10 before GST', function () {
  check({ items: [item('1006', 640, 1), item('1512', 190, 2)], coupon: 'SAVE10' },
    [1020, 102, 45.9, 963.9], [1020, 102, 45.9, 963.9], [[5, 28.8], [5, 17.1]]);
});

test('#1004 caps SAVE10 at ₹150', function () {
  check({ items: [item('1508', 1120, 2)], coupon: 'SAVE10' },
    [2240, 150, 104.5, 2194.5], [2240, 150, 104.5, 2194.5], [[5, 104.5]]);
});

test('CURRENT BEHAVIOUR: #1008 matches at 18% without a coupon', function () {
  check({ items: [item('0902', 140, 1), item('2106', 180, 2)], coupon: '' },
    [500, 0, 90, 590], [500, 0, 90, 590], [[18, 25.2], [18, 64.8]]);
});

test('Capped SAVE10 matches checkout across mixed GST slabs', function () {
  var items = [item('1508', 1120, 2), item('0405', 260, 1)];
  var checkout = pricing.computeTotals(items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.equal(figures.discount, 150);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(figures[key], checkout[key], key);
  });
  assert.equal(figures.rows.length, checkout.lines.length);
  checkout.lines.forEach(function (line, index) {
    var row = figures.rows[index];
    assert.equal(row.hsn, line.hsn);
    assert.equal(row.line, line.gross);
    assert.equal(row.gstPercent, line.gstPercent);
    assert.equal(row.lineTax, line.tax);
  });
});
