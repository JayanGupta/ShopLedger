'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(name, hsn, price, qty, gstRate) {
  return { name: name, sku: name, hsn: hsn, price: price, qty: qty, gstRate: gstRate };
}

var cases = [
  {
    name: 'Invoice matches checkout for #1001 mixed 5% and 12% GST without coupon',
    items: [item('Rice', '1006', 640, 1, undefined), item('Ghee', '0405', 450, 1, undefined)],
    coupon: '',
    expected: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rates: [5, 12] }
  },
  {
    name: 'Invoice matches checkout for #1002 SAVE10 coupon',
    items: [item('Rice', '1006', 640, 1, undefined), item('Tea', '0902', 140, 1, undefined)],
    coupon: 'SAVE10',
    expected: { subtotal: 780, discount: 78, tax: 51.48, cgst: 25.74, sgst: 25.74, total: 753.48, rates: [5, 18] }
  },
  {
    name: 'Invoice matches checkout for #1004 SAVE10 capped coupon and HSN slab',
    items: [item('Groundnut oil', '1508', 1120, 2, undefined)],
    coupon: 'SAVE10',
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] }
  },
  {
    name: 'Invoice matches checkout for #1008 all 18% GST without coupon',
    items: [item('Tea', '0902', 140, 2, undefined), item('Coffee', '0901', 300, 1, undefined)],
    coupon: '',
    expected: { subtotal: 580, discount: 0, tax: 104.4, cgst: 52.2, sgst: 52.2, total: 684.4, rates: [18, 18] }
  }
];

cases.forEach(function (fixture) {
  test(fixture.name, function () {
    var invoiceFigures = invoice.computeInvoiceFigures({ items: fixture.items, coupon: fixture.coupon });
    var checkoutFigures = pricing.computeTotals(fixture.items, fixture.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rates: invoiceFigures.rows.map(function (row) { return row.gstPercent; })
    }, fixture.expected);

    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total
    }, fixture.name.indexOf('#1004') !== -1
      ? { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
      : fixture.name.indexOf('#1002') !== -1
        ? { subtotal: 780, discount: 78, tax: 51.48, total: 753.48 }
        : fixture.name.indexOf('#1001') !== -1
          ? { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
          : { subtotal: 580, discount: 0, tax: 104.4, total: 684.4 });
  });
});


test('Invoice figures match checkout for HSN slabs and the capped SAVE10 discount', function () {
  var items = [
    item('Rice', '1006', 640, 1, undefined),
    item('Groundnut oil', '1508', 1120, 2, undefined)
  ];
  var checkout = pricing.computeTotals(items, 'SAVE10');
  var figures = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.equal(figures.subtotal, checkout.subtotal);
  assert.equal(figures.discount, checkout.discount);
  assert.equal(figures.tax, checkout.tax);
  assert.equal(figures.total, checkout.total);
  assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), [5, 5]);
});
