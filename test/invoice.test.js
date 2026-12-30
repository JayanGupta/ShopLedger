var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Representative in-memory orders using the HSN-only lines saved at checkout.
var cases = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 500, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 1140, discount: 0, tax: 92, cgst: 46, sgst: 46, total: 1232 },
    rates: [5, 12], lineTaxes: [32, 60],
    checkout: { discount: 0, tax: 92, total: 1232 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 800, qty: 1, hsn: '1006' }],
    invoice: { subtotal: 800, discount: 80, tax: 36, cgst: 18, sgst: 18, total: 756 },
    rates: [5], lineTaxes: [36],
    checkout: { discount: 80, tax: 36, total: 756 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 1400, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 840, qty: 1, hsn: '0405' }
    ],
    invoice: { subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36 },
    rates: [5, 12], lineTaxes: [65.31, 94.05],
    checkout: { discount: 150, tax: 159.36, total: 2249.36 }
  },
  {
    id: 1008,
    coupon: '',
    items: [{ name: 'Tea', price: 500, qty: 2, hsn: '0902' }],
    invoice: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180 },
    rates: [18], lineTaxes: [180],
    checkout: { discount: 0, tax: 180, total: 1180 }
  }
];

cases.forEach(function (example) {
  test('CURRENT BEHAVIOUR: invoice for #' + example.id, function () {
    var figures = invoice.computeInvoiceFigures(example);
    var checkout = pricing.computeTotals(example.items, example.coupon);
    Object.keys(example.invoice).forEach(function (key) {
      assert.equal(figures[key], example.invoice[key], key);
    });
    assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), example.rates);
    assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }), example.lineTaxes);
    Object.keys(example.checkout).forEach(function (key) {
      assert.equal(checkout[key], example.checkout[key], 'checkout ' + key);
    });
  });
});

test('Invoice matches checkout for mixed slabs with capped SAVE10', function () {
  var example = cases[2];
  var checkout = pricing.computeTotals(example.items, example.coupon);
  var figures = invoice.computeInvoiceFigures(example);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(figures[key], checkout[key], key);
  });
  assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }),
    checkout.lines.map(function (line) { return line.gstPercent; }));
  assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }),
    checkout.lines.map(function (line) { return line.tax; }));
});
