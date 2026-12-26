var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var cases = [
  { id: 1001, items: [
    { name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: 5 },
    { name: 'Ghee', price: 250, qty: 1, hsn: '0405', gstRate: 12 }
  ], expected: [450, 0, 40, 20, 20, 490], rates: [5, 12] },
  { id: 1002, coupon: 'SAVE10', items: [
    { name: 'Tea', price: 400, qty: 2, hsn: '0902', gstRate: 18 }
  ], expected: [800, 80, 129.6, 64.8, 64.8, 849.6], rates: [18] },
  { id: 1004, coupon: 'SAVE10', items: [
    { name: 'Tea', price: 1120, qty: 2, hsn: '0902', gstRate: 18 }
  ], expected: [2240, 150, 376.2, 188.1, 188.1, 2466.2], rates: [18] },
  { id: 1008, items: [
    { name: 'Tea', price: 100, qty: 2, hsn: '0902', gstRate: 18 },
    { name: 'Coffee', price: 150, qty: 2, hsn: '0901', gstRate: 18 }
  ], expected: [500, 0, 90, 45, 45, 590], rates: [18, 18] }
];

cases.forEach(function (order) {
  test((order.coupon ? 'Checkout totals: invoice #' : 'CURRENT BEHAVIOUR: invoice #') + order.id, function () {
    var figures = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);
    assert.equal(figures.subtotal, checkout.subtotal);
    assert.deepEqual([figures.subtotal, figures.discount, figures.tax,
      figures.cgst, figures.sgst, figures.total], order.expected);
    assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), order.rates);
  });
});

test('Invoice matches checkout after capped discount and HSN tax', function () {
  var items = [
    { name: 'Rice', price: 1120, qty: 1, hsn: '1006' },
    { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' }
  ];
  var figures = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });
  var checkout = pricing.computeTotals(items, 'SAVE10');
  assert.deepEqual([figures.subtotal, figures.discount, figures.tax, figures.cgst,
    figures.sgst, figures.total], [checkout.subtotal, checkout.discount, checkout.tax,
    checkout.cgst, checkout.sgst, checkout.total]);
  assert.deepEqual(figures.rows.map(function (row) { return [row.hsn, row.gstPercent, row.lineTax]; }),
    checkout.lines.map(function (line) { return [line.hsn, line.gstPercent, line.tax]; }));
});
