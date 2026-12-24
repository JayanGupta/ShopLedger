var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Omit gstRate on HSN-only lines, as checkout does.
var rice = { name: 'Rice', price: 100, qty: 2, hsn: '1006' };
var ghee = { name: 'Ghee', price: 250, qty: 2, hsn: '0405', gstRate: 12 };

test('Mixed HSN lines match checkout after SAVE10', function () {
  var order = { items: [rice, { name: 'Butter', price: 250, qty: 2, hsn: '0405' }], coupon: 'SAVE10' };
  var bill = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures.rows.map(function (row) {
    return [row.gstPercent, row.line, row.lineTax];
  }), bill.lines.map(function (line) {
    return [line.gstPercent, line.gross, line.tax];
  }));
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(figures[key], bill[key], key);
  });
});

function check(order, expected, billedTotal) {
  var bill = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  assert.equal(bill.total, billedTotal);
  assert.deepEqual({
    subtotal: figures.subtotal, discount: figures.discount, tax: figures.tax,
    cgst: figures.cgst, sgst: figures.sgst, total: figures.total,
    lines: figures.rows.map(function (row) {
      return [row.gstPercent, row.lineTax];
    })
  }, expected);
}

test('#1001 uses 5% and 12% HSN slabs', function () {
  check({ id: 1001, items: [rice, { name: 'Butter', price: 100, qty: 1, hsn: '0405' }], coupon: '' }, {
    subtotal: 300, discount: 0, tax: 22, cgst: 11, sgst: 11, total: 322,
    lines: [[5, 10], [12, 12]]
  }, 322);
});

test('#1002 applies SAVE10 before GST', function () {
  check({ id: 1002, items: [ghee], coupon: 'SAVE10' }, {
    subtotal: 500, discount: 50, tax: 54, cgst: 27, sgst: 27, total: 504,
    lines: [[12, 54]]
  }, 504);
});

test('#1004 caps SAVE10 at ₹150', function () {
  var oil = { name: 'Oil', price: 224, qty: 10, hsn: '1512', gstRate: 5 };
  check({ id: 1004, items: [oil], coupon: 'SAVE10' }, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    lines: [[5, 104.5]]
  }, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008 matches 18% without a coupon', function () {
  var tea = { name: 'Tea', price: 125, qty: 2, hsn: '0902' };
  var coffee = { name: 'Coffee', price: 150, qty: 1, hsn: '0901', gstRate: 18 };
  check({ id: 1008, items: [tea, coffee], coupon: '' }, {
    subtotal: 400, discount: 0, tax: 72, cgst: 36, sgst: 36, total: 472,
    lines: [[18, 45], [18, 27]]
  }, 472);
});
