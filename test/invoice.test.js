var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function rice(price, qty, gstRate) {
  return { name: 'Rice', price: price, qty: qty, hsn: '1006', gstRate: gstRate };
}

function ghee(price, qty, gstRate) {
  return { name: 'Ghee', price: price, qty: qty, hsn: '0405', gstRate: gstRate };
}

function check(order, billed, printed) {
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  var fields = ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'];
  fields.forEach(function (key) {
    assert.equal(checkout[key], billed[key], 'checkout ' + key);
    assert.equal(figures[key], printed[key], 'invoice ' + key);
  });
  assert.deepEqual(checkout.lines.map(function (line) {
    return [line.gstPercent, line.tax];
  }), billed.lines);
  assert.deepEqual(figures.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), printed.lines);
}

test('CURRENT BEHAVIOUR: #1001 HSN selects 5% and 12%', function () {
  var order = { items: [rice(100, 2, null), ghee(400, 1, null)], coupon: '' };
  var expected = {
    subtotal: 600, discount: 0, tax: 58, cgst: 29, sgst: 29, total: 658,
    lines: [[5, 10], [12, 48]]
  };
  check(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 applies before GST', function () {
  var order = { items: [rice(100, 2, 5), ghee(400, 1, 12)], coupon: 'SAVE10' };
  var expected = {
    subtotal: 600, discount: 60, tax: 52.2, cgst: 26.1, sgst: 26.1, total: 592.2,
    lines: [[5, 9], [12, 43.2]]
  };
  check(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 caps at 150 before GST', function () {
  var order = { items: [rice(140, 8, 5), ghee(560, 2, 12)], coupon: 'SAVE10' };
  var expected = {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65,
    lines: [[5, 52.25], [12, 125.4]]
  };
  check(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1008 all 18% without a coupon', function () {
  var items = [
    { name: 'Tea', price: 100, qty: 2, hsn: '0902', gstRate: 18 },
    { name: 'Coffee', price: 300, qty: 1, hsn: '0901', gstRate: 18 }
  ];
  var expected = {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    lines: [[18, 36], [18, 54]]
  };
  check({ items: items, coupon: '' }, expected, expected);
});

test('Invoice matches checkout for capped SAVE10 with HSN-only oil', function () {
  var order = {
    items: [{ name: 'Groundnut oil', hsn: '1508', price: 280, qty: 8 }],
    coupon: 'SAVE10'
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.total, checkout.total);
  assert.equal(figures.discount, 150);
  assert.equal(figures.rows[0].gstPercent, 5);
  assert.equal(figures.rows[0].lineTax, 104.5);
  assert.equal(figures.tax, checkout.tax);
});
