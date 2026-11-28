'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function calculateBoth(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(order.items, order.coupon)
  };
}

function assertInvoiceFigures(actual, expected) {
  assert.deepEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    cgst: actual.cgst,
    sgst: actual.sgst,
    total: actual.total,
    rows: actual.rows.map(function (row) {
      return {
        hsn: row.hsn,
        qty: row.qty,
        price: row.price,
        gstPercent: row.gstPercent,
        line: row.line,
        lineTax: row.lineTax
      };
    })
  }, expected);
}

test('CURRENT BEHAVIOUR: #1001 no-coupon mixed 5% and 18% GST invoice', function () {
  var order = {
    id: 1001,
    coupon: '',
    items: [
      { id: 8, name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2, gstRate: 18 },
      { id: 2, name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2, gstRate: 5 }
    ]
  };
  var result = calculateBoth(order);

  assertInvoiceFigures(result.invoice, {
    subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9,
    rows: [
      { hsn: '0902', qty: 2, price: 140, gstPercent: 18, line: 280, lineTax: 50.4 },
      { hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 }
    ]
  });
  assert.deepEqual({ tax: result.checkout.tax, total: result.checkout.total }, { tax: 66.9, total: 676.9 });
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 discount is capped and applied before GST', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { id: 4, name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2, gstRate: 5 }
    ]
  };
  var result = calculateBoth(order);

  assertInvoiceFigures(result.invoice, {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
    rows: [
      { hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.deepEqual({ discount: result.checkout.discount, tax: result.checkout.tax, total: result.checkout.total },
    { discount: 102, tax: 45.9, total: 963.9 });
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 invoice applies the ₹150 cap before GST', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 99, name: '5% GST goods', sku: 'TEST-5', hsn: '1006', price: 2240, qty: 1, gstRate: 5 }
    ]
  };
  var result = calculateBoth(order);

  assertInvoiceFigures(result.invoice, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    rows: [{ hsn: '1006', qty: 1, price: 2240, gstPercent: 5, line: 2240, lineTax: 104.5 }]
  });
  assert.deepEqual({ discount: result.checkout.discount, tax: result.checkout.tax, total: result.checkout.total },
    { discount: 150, tax: 104.5, total: 2194.5 });
});

test('CURRENT BEHAVIOUR: #1008 no-coupon all-18% invoice and checkout agree', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { id: 98, name: '18% GST item A', sku: 'TEST-18A', hsn: '0902', price: 100, qty: 2, gstRate: 18 },
      { id: 97, name: '18% GST item B', sku: 'TEST-18B', hsn: '0901', price: 300, qty: 1, gstRate: 18 }
    ]
  };
  var result = calculateBoth(order);

  assertInvoiceFigures(result.invoice, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    rows: [
      { hsn: '0902', qty: 2, price: 100, gstPercent: 18, line: 200, lineTax: 36 },
      { hsn: '0901', qty: 1, price: 300, gstPercent: 18, line: 300, lineTax: 54 }
    ]
  });
  assert.deepEqual({ tax: result.checkout.tax, total: result.checkout.total }, { tax: 90, total: 590 });
});

test('CURRENT BEHAVIOUR: invoice matches checkout for capped SAVE10 mixed HSN slabs', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 96, name: '5% GST goods', sku: 'TEST-5', hsn: '1006', price: 1400, qty: 1 },
      { id: 95, name: '12% GST goods', sku: 'TEST-12', hsn: '0405', price: 840, qty: 1 }
    ]
  };
  var result = calculateBoth(order);

  assert.deepEqual({
    subtotal: result.checkout.subtotal,
    discount: result.checkout.discount,
    tax: result.checkout.tax,
    cgst: result.checkout.cgst,
    sgst: result.checkout.sgst,
    total: result.checkout.total
  }, { subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36 });
  assertInvoiceFigures(result.invoice, {
    subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36,
    rows: [
      { hsn: '1006', qty: 1, price: 1400, gstPercent: 5, line: 1400, lineTax: 65.31 },
      { hsn: '0405', qty: 1, price: 840, gstPercent: 12, line: 840, lineTax: 94.05 }
    ]
  });
});


