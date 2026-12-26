var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Representative in-memory orders; checkout normally stores HSN without gstRate.
var cases = [
  {
    id: 1001,
    items: [
      { id: 1, name: 'Rice', price: 100, qty: 2, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 250, qty: 1, hsn: '0405' }
    ],
    coupon: '',
    invoice: { subtotal: 450, discount: 0, tax: 40, cgst: 20, sgst: 20, total: 490, rates: [5, 12], lineTax: [10, 30] },
    checkout: { subtotal: 450, discount: 0, tax: 40, total: 490, rates: [5, 12] }
  },
  {
    id: 1002,
    items: [{ id: 2, name: 'Ghee', price: 800, qty: 1, hsn: '0405' }],
    coupon: 'SAVE10',
    invoice: { subtotal: 800, discount: 80, tax: 86.4, cgst: 43.2, sgst: 43.2, total: 806.4, rates: [12], lineTax: [86.4] },
    checkout: { subtotal: 800, discount: 80, tax: 86.4, total: 806.4, rates: [12] }
  },
  {
    id: 1004,
    items: [{ id: 1, name: 'Rice', price: 2240, qty: 1, hsn: '1006' }],
    coupon: 'SAVE10',
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5], lineTax: [104.5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5] }
  },
  {
    id: 1008,
    items: [
      { id: 3, name: 'Tea', price: 100, qty: 2, hsn: '0902', gstRate: 18 },
      { id: 4, name: 'Coffee', price: 50, qty: 2, hsn: '0901', gstRate: 18 }
    ],
    coupon: '',
    invoice: { subtotal: 300, discount: 0, tax: 54, cgst: 27, sgst: 27, total: 354, rates: [18, 18], lineTax: [36, 18] },
    checkout: { subtotal: 300, discount: 0, tax: 54, total: 354, rates: [18, 18] }
  }
];

cases.forEach(function (example) {
  test('CURRENT BEHAVIOUR: invoice figures for #' + example.id, function () {
    var result = invoice.computeInvoiceFigures(example);
    var checkout = pricing.computeTotals(example.items, example.coupon);
    assert.deepEqual({
      subtotal: result.subtotal, discount: result.discount, tax: result.tax,
      cgst: result.cgst, sgst: result.sgst, total: result.total,
      rates: result.rows.map(function (row) { return row.gstPercent; }),
      lineTax: result.rows.map(function (row) { return row.lineTax; })
    }, example.invoice);
    assert.deepEqual({
      subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total,
      rates: checkout.lines.map(function (line) { return line.gstPercent; })
    }, example.checkout);
  });
});

test('Invoice matches checkout for mixed GST slabs and a capped coupon', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 1240, qty: 1, hsn: '1006' },
      { id: 2, name: 'Ghee', price: 1000, qty: 1, hsn: '0405' }
    ]
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var result = invoice.computeInvoiceFigures(order);
  assert.deepEqual({
    subtotal: result.subtotal, discount: result.discount, tax: result.tax,
    cgst: result.cgst, sgst: result.sgst, total: result.total,
    lines: result.rows.map(function (row) { return [row.gstPercent, row.lineTax]; })
  }, {
    subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax,
    cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total,
    lines: checkout.lines.map(function (line) { return [line.gstPercent, line.tax]; })
  });
});
