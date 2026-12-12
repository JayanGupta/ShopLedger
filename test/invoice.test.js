'use strict';

var test = require('node:test');
var assert = require('node:assert');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var orders = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: 5 },
      { name: 'Ghee', price: 200, qty: 1, hsn: '0405', gstRate: 12 }
    ],
    expected: { subtotal: 400, discount: 0, tax: 34, cgst: 17, sgst: 17, total: 434, lineTaxes: [10, 24] }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
      { name: 'Sunflower Oil', price: 190, qty: 2, hsn: '1512', gstRate: 5 }
    ],
    expected: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, lineTaxes: [28.8, 17.1] }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', price: 1120, qty: 2, hsn: '1508', gstRate: 5 }
    ],
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, lineTaxes: [104.5] }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
      { name: 'Sherbet', price: 180, qty: 2, hsn: '2106', gstRate: 18 }
    ],
    expected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, lineTaxes: [25.2, 64.8] }
  }
];

orders.forEach(function (order) {
  var testName = order.id === 1002 || order.id === 1004
    ? 'invoice figures match checkout pricing for order #'
    : 'CURRENT BEHAVIOUR: invoice figures for order #';
  test(testName + order.id, function () {
    var actual = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total,
      lineTaxes: actual.rows.map(function (row) { return row.lineTax; })
    }, order.expected);
    assert.strictEqual(checkout.subtotal, order.expected.subtotal);
  });
});

test('invoice matches checkout totals for a capped coupon after discounting lines', function () {
  var order = orders[2];
  var actual = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    cgst: actual.cgst,
    sgst: actual.sgst,
    total: actual.total,
    lineTaxes: actual.rows.map(function (row) { return row.lineTax; })
  }, {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total,
    lineTaxes: checkout.lines.map(function (line) { return line.tax; })
  });
});
