'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function makeOrder(id, items, coupon) {
  return { id, items, coupon };
}

function assertCurrentFigures(order, expectedInvoice, expectedCheckout) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    total: invoiceFigures.total,
    rates: invoiceFigures.rows.map(function (row) { return row.gstPercent; })
  }, expectedInvoice);
  assert.deepEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    total: checkoutFigures.total,
    rates: checkoutFigures.lines.map(function (line) { return line.gstPercent; })
  }, expectedCheckout);
}

test('CURRENT BEHAVIOUR: #1001 invoice uses mixed HSN slabs with no coupon', function () {
  const order = makeOrder(1001, [
    { id: 1, name: 'Rice', price: 400, qty: 1, hsn: '1006', gstRate: undefined },
    { id: 2, name: 'Ghee', price: 210, qty: 1, hsn: '0405', gstRate: undefined }
  ], '');

  assertCurrentFigures(order,
    { subtotal: 610, discount: 0, tax: 45.2, total: 655.2, rates: [5, 12] },
    { subtotal: 610, discount: 0, tax: 45.2, total: 655.2, rates: [5, 12] });
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 to subtotal before slab tax', function () {
  const order = makeOrder(1002, [
    { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
    { id: 4, name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512', gstRate: undefined }
  ], 'SAVE10');

  assertCurrentFigures(order,
    { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5] },
    { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5] });
});

test('CURRENT BEHAVIOUR: #1004 invoice caps SAVE10 and uses the 5% HSN slab', function () {
  const order = makeOrder(1004, [
    { id: 5, name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508', gstRate: undefined }
  ], 'SAVE10');

  assertCurrentFigures(order,
    { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5] },
    { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5] });
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for all-18% items without a coupon', function () {
  const order = makeOrder(1008, [
    { id: 9, name: 'Coffee', price: 310, qty: 1, hsn: '0901', gstRate: undefined },
    { id: 8, name: 'Tea', price: 190, qty: 1, hsn: '0902', gstRate: undefined }
  ], '');

  assertCurrentFigures(order,
    { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18, 18] },
    { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18, 18] });
});

[
  makeOrder(1001, [
    { id: 1, name: 'Rice', price: 400, qty: 1, hsn: '1006', gstRate: undefined },
    { id: 2, name: 'Ghee', price: 210, qty: 1, hsn: '0405', gstRate: undefined }
  ], ''),
  makeOrder(1002, [
    { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
    { id: 4, name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512', gstRate: undefined }
  ], 'SAVE10'),
  makeOrder(1004, [
    { id: 5, name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508', gstRate: undefined }
  ], 'SAVE10'),
  makeOrder(1008, [
    { id: 9, name: 'Coffee', price: 310, qty: 1, hsn: '0901', gstRate: undefined },
    { id: 8, name: 'Tea', price: 190, qty: 1, hsn: '0902', gstRate: undefined }
  ], '')
].forEach(function (order) {
  test('CORRECT BEHAVIOUR: invoice matches checkout for order #' + order.id, function () {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      total: invoiceFigures.total,
      rates: invoiceFigures.rows.map(function (row) { return row.gstPercent; })
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total,
      rates: checkoutFigures.lines.map(function (line) { return line.gstPercent; })
    });
  });
});
