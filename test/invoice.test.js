var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Checkout stores HSN, price and quantity; gstRate is absent on stored lines.
var cases = [
  {
    name: '#1001 mixed 5% and 12%, no coupon',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 450, qty: 2, hsn: '0405' }
    ],
    coupon: '',
    invoice: [1540, 0, 140, 1680, [5, 12], [32, 108]],
    checkout: [1540, 0, 140, 1680, [5, 12]]
  },
  {
    name: '#1002 SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Oil', price: 190, qty: 2, hsn: '1512' }
    ],
    coupon: 'SAVE10',
    invoice: [1020, 102, 45.9, 963.9, [5, 5], [28.8, 17.1]],
    checkout: [1020, 102, 45.9, 963.9, [5, 5]]
  },
  {
    name: '#1004 capped SAVE10',
    items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }],
    coupon: 'SAVE10',
    invoice: [2240, 150, 104.5, 2194.5, [5], [104.5]],
    checkout: [2240, 150, 104.5, 2194.5, [5]]
  },
  {
    name: '#1008 all 18%, no coupon',
    items: [
      { name: 'Tea', price: 140, qty: 1, hsn: '0902' },
      { name: 'Syrup', price: 180, qty: 2, hsn: '2106' }
    ],
    coupon: '',
    invoice: [500, 0, 90, 590, [18, 18], [25.2, 64.8]],
    checkout: [500, 0, 90, 590, [18, 18]]
  }
];

cases.forEach(function (scenario) {
  test('CURRENT BEHAVIOUR: ' + scenario.name, function () {
    var order = { items: scenario.items, coupon: scenario.coupon };
    var figures = invoice.computeInvoiceFigures(order);
    var totals = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual([
      figures.subtotal, figures.discount, figures.tax, figures.total,
      figures.rows.map(function (row) { return row.gstPercent; }),
      figures.rows.map(function (row) { return row.lineTax; })
    ], scenario.invoice);
    assert.deepEqual([
      totals.subtotal, totals.discount, totals.tax, totals.total,
      totals.lines.map(function (line) { return line.gstPercent; })
    ], scenario.checkout);
  });
});

test('INVOICE: matches checkout for capped SAVE10', function () {
  var scenario = cases[2];
  var figures = invoice.computeInvoiceFigures({ items: scenario.items, coupon: scenario.coupon });
  var totals = pricing.computeTotals(scenario.items, scenario.coupon);
  assert.equal(figures.subtotal, totals.subtotal);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, totals.tax);
  assert.equal(figures.cgst, totals.cgst);
  assert.equal(figures.sgst, totals.sgst);
  assert.equal(figures.total, totals.total);
  assert.deepEqual(figures.rows.map(function (row) {
    return [row.gstPercent, row.lineTax];
  }), totals.lines.map(function (line) {
    return [line.gstPercent, line.tax];
  }));
});
