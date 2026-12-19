var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var cases = [
  {
    id: 1001,
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 450, qty: 1, hsn: '0405' }
    ],
    coupon: '',
    invoice: [1090, 0, 86, 1176],
    checkout: [1090, 0, 86, 1176],
    rates: [5, 12]
  },
  {
    id: 1002,
    items: [{ name: 'Rice', price: 1000, qty: 1, hsn: '1006' }],
    coupon: 'SAVE10',
    invoice: [1000, 100, 45, 945],
    checkout: [1000, 100, 45, 945],
    rates: [5]
  },
  {
    id: 1004,
    items: [{ name: 'Ghee', price: 1120, qty: 2, hsn: '0405' }],
    coupon: 'SAVE10',
    invoice: [2240, 150, 250.8, 2340.8],
    checkout: [2240, 150, 250.8, 2340.8],
    rates: [12]
  },
  {
    id: 1008,
    items: [{ name: 'Tea', price: 1000, qty: 1, hsn: '0902' }],
    coupon: '',
    invoice: [1000, 0, 180, 1180],
    checkout: [1000, 0, 180, 1180],
    rates: [18]
  }
];

function figures(result) {
  return [result.subtotal, result.discount, result.tax, result.total];
}

cases.forEach(function (order) {
  test('CURRENT BEHAVIOUR: order #' + order.id, function () {
    var printed = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(figures(printed), order.invoice);
    assert.deepEqual(figures(checkout), order.checkout);
    assert.deepEqual(printed.rows.map(function (row) { return row.gstPercent; }), order.rates);
  });
});

test('Invoice matches checkout GST slabs and capped coupon discount', function () {
  var order = {
    items: [
      { name: 'Rice', price: 640, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 480, qty: 2, hsn: '0405' }
    ],
    coupon: 'SAVE10'
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(printed), figures(checkout));
  assert.equal(printed.cgst, checkout.cgst);
  assert.equal(printed.sgst, checkout.sgst);
  assert.deepEqual(printed.rows.map(function (row) { return row.gstPercent; }),
    checkout.lines.map(function (line) { return line.gstPercent; }));
  assert.deepEqual(printed.rows.map(function (row) { return row.lineTax; }),
    checkout.lines.map(function (line) { return line.tax; }));
});
