var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(hsn, price, qty) {
  return { name: 'Product ' + hsn, hsn: hsn, price: price, qty: qty, gstRate: undefined };
}

function check(order, billed, expected, rows) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(checkout.total, billed);
  var { subtotal, discount, tax, cgst, sgst, total } = figures;
  assert.deepEqual({ subtotal, discount, tax, cgst, sgst, total }, expected);
  assert.deepEqual(figures.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), rows);
}

test('#1001 applies 5% and 12% HSN slabs', function () {
  check({ items: [item('1006', 100, 2), item('0405', 410, 1)], coupon: '' },
    669.2, { subtotal: 610, discount: 0, tax: 59.2, cgst: 29.6, sgst: 29.6, total: 669.2 },
    [[5, 10], [12, 49.2]]);
});

test('#1002 SAVE10 discounts before GST', function () {
  check({ items: [item('1006', 640, 1), item('1512', 190, 2)], coupon: 'SAVE10' },
    963.9, { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    [[5, 28.8], [5, 17.1]]);
});

test('#1004 limits SAVE10 to 150 before GST', function () {
  check({ items: [item('1006', 560, 4)], coupon: 'SAVE10' },
    2194.5, { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    [[5, 104.5]]);
});

test('CURRENT BEHAVIOUR: #1008 all 18% without coupon matches checkout', function () {
  check({ items: [item('0902', 140, 2), item('0901', 220, 1)], coupon: '' },
    590, { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    [[18, 50.4], [18, 39.6]]);
});

test('Invoice matches checkout for mixed slabs and capped SAVE10', function () {
  var order = { items: [item('1006', 560, 2), item('0405', 1120, 1)], coupon: 'SAVE10' };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(checkout.discount, 150);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(figures[key], checkout[key], key);
  });
  figures.rows.forEach(function (row, index) {
    var line = checkout.lines[index];
    assert.equal(row.gstPercent, line.gstPercent);
    assert.equal(row.lineTax, line.tax);
    assert.equal(row.line, line.gross);
  });
  assert.equal(figures.rows.length, checkout.lines.length);
});
