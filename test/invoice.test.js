'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function compare(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(order.items, order.coupon)
  };
}

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% items without a coupon', function () {
  var order = {
    id: 1001,
    coupon: '',
    items: [
      { id: 2, name: 'Toor Dal', sku: 'GRN-002', hsn: '0713', gstRate: 5, price: 165, qty: 2 },
      { id: 6, name: 'Ghee', sku: 'DRY-001', hsn: '0405', gstRate: 12, price: 450, qty: 1 }
    ]
  };
  var result = compare(order);

  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount, tax: result.invoice.tax,
      cgst: result.invoice.cgst, sgst: result.invoice.sgst, total: result.invoice.total,
      rowRates: result.invoice.rows.map(function (row) { return row.gstPercent; }),
      rowTaxes: result.invoice.rows.map(function (row) { return row.lineTax; }) },
    { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25,
      total: 850.5, rowRates: [5, 12], rowTaxes: [16.5, 54] }
  );
  assert.equal(result.checkout.tax, 70.5);
  assert.equal(result.checkout.total, 850.5);
});

test('INVOICE MATCHES CHECKOUT: #1002 SAVE10 uses subtotal discount before GST', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: 5, price: 640, qty: 1 },
      { id: 4, name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', gstRate: 5, price: 190, qty: 2 }
    ]
  };
  var result = compare(order);

  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount, tax: result.invoice.tax,
      cgst: result.invoice.cgst, sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
  );
  assert.deepEqual(
    { discount: result.checkout.discount, tax: result.checkout.tax, total: result.checkout.total },
    { discount: 102, tax: 45.9, total: 963.9 }
  );
});

test('INVOICE MATCHES CHECKOUT: #1004 SAVE10 applies the ₹150 coupon cap before GST', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', gstRate: 5, price: 1120, qty: 2 }
    ]
  };
  var result = compare(order);

  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount, tax: result.invoice.tax,
      cgst: result.invoice.cgst, sgst: result.invoice.sgst, total: result.invoice.total },
    { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  );
  assert.deepEqual(
    { discount: result.checkout.discount, tax: result.checkout.tax, total: result.checkout.total },
    { discount: 150, tax: 104.5, total: 2194.5 }
  );
});

test('CURRENT BEHAVIOUR: #1008 all-18% items without a coupon match checkout totals', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { id: 8, name: 'Tea', sku: 'BEV-001', hsn: '0902', gstRate: 18, price: 140, qty: 1 },
      { id: 12, name: 'Kokum Sherbet', sku: 'BEV-003', hsn: '2106', gstRate: 18, price: 180, qty: 2 }
    ]
  };
  var result = compare(order);

  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount, tax: result.invoice.tax,
      cgst: result.invoice.cgst, sgst: result.invoice.sgst, total: result.invoice.total,
      rowRates: result.invoice.rows.map(function (row) { return row.gstPercent; }) },
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rowRates: [18, 18] }
  );
  assert.equal(result.checkout.tax, 90);
  assert.equal(result.checkout.total, 590);
});

test('CORRECT BEHAVIOUR: invoice matches HSN slab and capped pre-tax coupon checkout totals', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ]
  };
  var result = compare(order);

  assert.deepEqual(
    { subtotal: result.invoice.subtotal, discount: result.invoice.discount, tax: result.invoice.tax,
      cgst: result.invoice.cgst, sgst: result.invoice.sgst, total: result.invoice.total,
      rowRates: result.invoice.rows.map(function (row) { return row.gstPercent; }),
      rowTaxes: result.invoice.rows.map(function (row) { return row.lineTax; }) },
    { subtotal: result.checkout.subtotal, discount: result.checkout.discount, tax: result.checkout.tax,
      cgst: result.checkout.cgst, sgst: result.checkout.sgst, total: result.checkout.total,
      rowRates: result.checkout.lines.map(function (line) { return line.gstPercent; }),
      rowTaxes: result.checkout.lines.map(function (line) { return line.tax; }) }
  );
});
