var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Leave gstRate unset to exercise the HSN lookup on ordinary order lines.
function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

function check(order, billedTotal, expected, lines) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(checkout.total, billedTotal);
  var { subtotal, discount, tax, cgst, sgst, total } = figures;
  assert.deepEqual({ subtotal, discount, tax, cgst, sgst, total }, expected);
  assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]), lines);
}

test('#1001 prints the 5% and 12% HSN slabs', function () {
  check({
    items: [item('Rice', 100, 2, '1006'), item('Ghee', 300, 1, '0405')],
    coupon: ''
  }, 546, {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546
  }, [[5, 10], [12, 36]]);
});

test('#1002 applies SAVE10 before GST', function () {
  check({
    items: [item('Rice', 640, 1, '1006'), item('Oil', 190, 2, '1512')],
    coupon: 'SAVE10'
  }, 963.90, {
    subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90
  }, [[5, 28.80], [5, 17.10]]);
});

test('#1004 caps SAVE10 at ₹150 before GST', function () {
  check({
    items: [item('Groundnut oil', 1120, 2, '1508')],
    coupon: 'SAVE10'
  }, 2194.50, {
    subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50
  }, [[5, 104.50]]);
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', function () {
  check({
    items: [item('Tea', 140, 1, '0902'), item('Syrup', 180, 2, '2106')],
    coupon: ''
  }, 590, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  }, [[18, 25.20], [18, 64.80]]);
});

test('invoice matches checkout for mixed slabs and a capped coupon', function () {
  var order = {
    items: [item('Rice', 600, 2, '1006'), item('Ghee', 400, 2, '0405')],
    coupon: 'SAVE10'
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  for (var key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(figures[key], checkout[key], key);
  }
  assert.deepEqual(
    figures.rows.map(row => [row.gstPercent, row.lineTax, row.line]),
    checkout.lines.map(line => [line.gstPercent, line.tax, line.gross])
  );
});
