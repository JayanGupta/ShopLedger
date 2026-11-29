var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function summary(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  };
}

function invoiceLines(figures) {
  return figures.rows.map(function (row) {
    return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
  });
}

test('CURRENT BEHAVIOUR: #1001 invoice uses the 5% and 12% HSN rates', function () {
  var order = {
    id: 1001,
    coupon: '',
    // Checkout-style lines carry HSN but omit gstRate.
    items: [
      { name: 'Rice', hsn: '1006', price: 200, qty: 2 },
      { name: 'Ghee', hsn: '0405', price: 105, qty: 2 }
    ]
  };
  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(summary(printed), summary(billed));
  assert.deepEqual(invoiceLines(printed), [
    { gstPercent: 5, line: 400, lineTax: 20 },
    { gstPercent: 12, line: 210, lineTax: 25.2 }
  ]);
  assert.deepEqual(summary(billed), {
    subtotal: 610, discount: 0, tax: 45.2, cgst: 22.6, sgst: 22.6, total: 655.2
  });
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [{ name: 'Coffee', hsn: '0901', gstRate: 18, price: 300, qty: 2 }]
  };
  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(summary(printed), summary(billed));
  assert.deepEqual(invoiceLines(printed), [
    { gstPercent: 18, line: 600, lineTax: 97.2 }
  ]);
  assert.deepEqual(summary(billed), {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
});

test('CURRENT BEHAVIOUR: #1004 invoice honours the ₹150 SAVE10 cap', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Tea', hsn: '0902', gstRate: 18, price: 280, qty: 8 }]
  };
  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(summary(printed), summary(billed));
  assert.deepEqual(invoiceLines(printed), [
    { gstPercent: 18, line: 2240, lineTax: 376.2 }
  ]);
  assert.deepEqual(summary(billed), {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2
  });
});

test('CURRENT BEHAVIOUR: #1008 all-18% order without a coupon matches checkout', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', hsn: '0902', price: 140, qty: 2 },
      { name: 'Coffee', hsn: '0901', price: 320, qty: 1 }
    ]
  };
  var printed = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(summary(printed), {
    subtotal: 600, discount: 0, tax: 108, cgst: 54, sgst: 54, total: 708
  });
  assert.deepEqual(invoiceLines(printed), [
    { gstPercent: 18, line: 280, lineTax: 50.4 },
    { gstPercent: 18, line: 320, lineTax: 57.6 }
  ]);
  assert.deepEqual(summary(billed), summary(printed));
});

test('invoice matches checkout for mixed HSN rates with capped SAVE10', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', hsn: '1006', price: 800, qty: 2 },
      { name: 'Ghee', hsn: '0405', price: 640, qty: 1 }
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(summary(billed), {
    subtotal: 2240, discount: 150, tax: 146.3, cgst: 73.15, sgst: 73.15, total: 2236.3
  });
  assert.deepEqual(summary(printed), summary(billed));
  assert.deepEqual(invoiceLines(printed), [
    { gstPercent: 5, line: 1600, lineTax: 74.64 },
    { gstPercent: 12, line: 640, lineTax: 71.66 }
  ]);
});
