'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function compare(order) {
  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var checkoutFigures = pricing.computeTotals(order.items, order.coupon);
  return { invoice: invoiceFigures, checkout: checkoutFigures };
}

function assertInvoiceFigures(actual, expected) {
  assert.deepStrictEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    cgst: actual.cgst,
    sgst: actual.sgst,
    total: actual.total
  }, expected);
}

test('CURRENT BEHAVIOUR: order #1001 invoice uses supplied 5% and 12% GST rates', function () {
  var order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 100, qty: 2 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', gstRate: 12, price: 200, qty: 1 }
    ]
  };
  var figures = compare(order);

  assertInvoiceFigures(figures.invoice, {
    subtotal: 400, discount: 0, tax: 34, cgst: 17, sgst: 17, total: 434
  });
  assert.deepStrictEqual(figures.invoice.rows.map(function (row) { return row.gstPercent; }), [5, 12]);
  assert.strictEqual(figures.checkout.tax, 34);
  assert.strictEqual(figures.checkout.total, 434);
});

test('CORRECT BEHAVIOUR: order #1002 invoice matches checkout SAVE10 totals', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Coffee', sku: 'COFFEE', hsn: '0901', gstRate: 18, price: 1000, qty: 1 }
    ]
  };
  var figures = compare(order);

  assertInvoiceFigures(figures.invoice, {
    subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062
  });
  assert.strictEqual(figures.checkout.discount, 100);
  assert.strictEqual(figures.checkout.tax, 162);
  assert.strictEqual(figures.checkout.total, 1062);
});

test('CORRECT BEHAVIOUR: order #1004 invoice applies SAVE10 cap before tax', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 1000, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', gstRate: 12, price: 1240, qty: 1 }
    ]
  };
  var figures = compare(order);

  assertInvoiceFigures(figures.invoice, {
    subtotal: 2240, discount: 150, tax: 185.49, cgst: 92.75, sgst: 92.74, total: 2275.49
  });
  assert.strictEqual(figures.checkout.discount, 150);
  assert.strictEqual(figures.checkout.tax, 185.49);
  assert.strictEqual(figures.checkout.total, 2275.49);
});

test('CURRENT BEHAVIOUR: order #1008 invoice totals an all-18% no-coupon order', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Coffee', sku: 'COFFEE', hsn: '0901', gstRate: 18, price: 250, qty: 4 }
    ]
  };
  var figures = compare(order);

  assertInvoiceFigures(figures.invoice, {
    subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180
  });
  assert.strictEqual(figures.invoice.rows[0].gstPercent, 18);
  assert.strictEqual(figures.checkout.tax, 180);
  assert.strictEqual(figures.checkout.total, 1180);
});

test('REGRESSION: invoice matches checkout for HSN GST and capped SAVE10', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ]
  };
  var figures = compare(order);

  assertInvoiceFigures(figures.invoice, {
    subtotal: figures.checkout.subtotal,
    discount: figures.checkout.discount,
    tax: figures.checkout.tax,
    cgst: figures.checkout.cgst,
    sgst: figures.checkout.sgst,
    total: figures.checkout.total
  });
  assert.strictEqual(figures.invoice.rows[0].gstPercent, 5);
  assert.strictEqual(figures.invoice.rows[0].lineTax, figures.checkout.lines[0].tax);
});
