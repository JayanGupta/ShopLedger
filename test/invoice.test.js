'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var cases = [
  {
    name: 'order #1001: mixed HSN slabs without a coupon',
    items: [
      { id: 8, name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
      { id: 2, name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 }
    ],
    coupon: '',
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
    printed: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
    printedRates: [18, 5]
  },
  {
    name: 'order #1002: SAVE10 on 5% items',
    items: [
      { id: 1, name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1 },
      { id: 4, name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 }
    ],
    coupon: 'SAVE10',
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    printed: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    printedRates: [5, 5]
  },
  {
    name: 'order #1004: SAVE10 reaches its discount cap',
    items: [
      { id: 5, name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2 }
    ],
    coupon: 'SAVE10',
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    printed: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    printedRates: [5]
  },
  {
    name: 'order #1008: all 18% items without a coupon',
    items: [
      { id: 8, name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1 },
      { id: 12, name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2 }
    ],
    coupon: '',
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    printed: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    printedRates: [18, 18]
  }
];

cases.forEach(function (example) {
  test('INVOICE MATCHES CHECKOUT: ' + example.name, function () {
    var checkout = pricing.computeTotals(example.items, example.coupon);
    var printed = invoice.computeInvoiceFigures({
      items: example.items,
      coupon: example.coupon,
      total: example.checkout.total
    });

    assert.deepEqual({
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total
    }, example.checkout);
    assert.deepEqual({
      subtotal: printed.subtotal,
      discount: printed.discount,
      tax: printed.tax,
      total: printed.total
    }, example.printed);
    assert.deepEqual(printed.rows.map(function (row) {
      return row.gstPercent;
    }), example.printedRates);
  });
});

test('REGRESSION: invoice totals and GST match checkout for SAVE10', function () {
  var example = cases[1];
  var checkout = pricing.computeTotals(example.items, example.coupon);
  var printed = invoice.computeInvoiceFigures({
    items: example.items,
    coupon: example.coupon,
    total: checkout.total
  });

  assert.deepEqual({
    subtotal: printed.subtotal,
    discount: printed.discount,
    tax: printed.tax,
    total: printed.total
  }, {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    total: checkout.total
  });
  assert.deepEqual(printed.rows.map(function (row) {
    return row.gstPercent;
  }), checkout.lines.map(function (line) {
    return line.gstPercent;
  }));
});
