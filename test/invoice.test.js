'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, name, hsn, price, qty) {
  return { id, name, sku: 'SKU-' + id, hsn, price, qty, gstRate: undefined };
}

function calculate(id, items, coupon) {
  const order = { id, items, coupon };
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(items, coupon)
  };
}

test('CURRENT BEHAVIOUR: #1001-shaped 5% and 12% lines use HSN GST on invoice', function () {
  const result = calculate(1001, [
    item(2, 'Toor Dal', '0713', 165, 2),
    item(6, 'Ghee', '0405', 450, 1)
  ], '');

  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount, tax: result.invoice.tax, cgst: result.invoice.cgst, sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5 }
  );
  assert.deepEqual(result.invoice.rows.map(function (row) { return row.gstPercent; }), [5, 12]);
  assert.equal(result.checkout.tax, 70.5);
  assert.equal(result.checkout.total, 850.5);
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 invoice applies discount before HSN GST', function () {
  const result = calculate(1002, [
    item(1, 'Rice', '1006', 640, 1),
    item(4, 'Sunflower Oil', '1512', 190, 2)
  ], 'SAVE10');

  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount, tax: result.invoice.tax, cgst: result.invoice.cgst, sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  );
  assert.deepEqual(result.invoice.rows.map(function (row) { return row.gstPercent; }), [5, 5]);
  assert.equal(result.checkout.discount, 102);
  assert.equal(result.checkout.tax, 45.9);
  assert.equal(result.checkout.total, 963.9);
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 invoice respects the ₹150 cap', function () {
  const result = calculate(1004, [
    item(5, 'Groundnut Oil', '1508', 1120, 2)
  ], 'SAVE10');

  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount, tax: result.invoice.tax, cgst: result.invoice.cgst, sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  );
  assert.equal(result.invoice.rows[0].gstPercent, 5);
  assert.equal(result.checkout.discount, 150);
  assert.equal(result.checkout.tax, 104.5);
  assert.equal(result.checkout.total, 2194.5);
});

test('CURRENT BEHAVIOUR: #1008-shaped 18% no-coupon invoice matches checkout', function () {
  const result = calculate(1008, [
    item(8, 'Tea', '0902', 140, 1),
    item(12, 'Kokum Concentrate', '2106', 180, 2)
  ], '');

  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount, tax: result.invoice.tax, cgst: result.invoice.cgst, sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  );
  assert.deepEqual(result.invoice.rows.map(function (row) { return row.gstPercent; }), [18, 18]);
  assert.equal(result.checkout.tax, 90);
  assert.equal(result.checkout.total, 590);
});

test('FIX EXPECTED BEHAVIOUR: invoice GST, discount, and total match checkout', function () {
  const orders = [
    { id: 1001, items: [item(2, 'Toor Dal', '0713', 165, 2), item(6, 'Ghee', '0405', 450, 1)], coupon: '' },
    { id: 1002, items: [item(1, 'Rice', '1006', 640, 1), item(4, 'Sunflower Oil', '1512', 190, 2)], coupon: 'SAVE10' },
    { id: 1004, items: [item(5, 'Groundnut Oil', '1508', 1120, 2)], coupon: 'SAVE10' },
    { id: 1008, items: [item(8, 'Tea', '0902', 140, 1), item(12, 'Kokum Concentrate', '2106', 180, 2)], coupon: '' }
  ];

  orders.forEach(function (order) {
    const actual = invoice.computeInvoiceFigures(order);
    const expected = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(
      { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, cgst: actual.cgst, sgst: actual.sgst, total: actual.total },
      { subtotal: expected.subtotal, discount: expected.discount, tax: expected.tax, cgst: expected.cgst, sgst: expected.sgst, total: expected.total },
      'invoice totals must match checkout for order #' + order.id
    );
    assert.deepEqual(actual.rows.map(function (row) { return row.gstPercent; }), expected.lines.map(function (line) { return line.gstPercent; }));
    assert.deepEqual(actual.rows.map(function (row) { return row.lineTax; }), expected.lines.map(function (line) { return line.tax; }));
  });
});
