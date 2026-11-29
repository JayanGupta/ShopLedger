var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function assertFigures(actual, expected) {
  assert.deepEqual({
    subtotal: actual.subtotal,
    discount: actual.discount,
    tax: actual.tax,
    cgst: actual.cgst,
    sgst: actual.sgst,
    total: actual.total
  }, expected);
}

function assertInvoiceRows(figures, expected) {
  assert.deepEqual(figures.rows.map(function (row) {
    return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
  }), expected);
}

test('#1001 invoice uses mixed HSN slabs without explicit gstRate', function () {
  var order = {
    id: 1001,
    coupon: '',
    // Checkout line snapshots carry HSN and omit gstRate.
    items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 300, qty: 1, hsn: '0405' }
    ]
  };

  var figures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assertFigures(figures, {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546
  });
  assertFigures(billed, {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546
  });
  assertInvoiceRows(figures, [
    { gstPercent: 5, line: 200, lineTax: 10 },
    { gstPercent: 12, line: 300, lineTax: 36 }
  ]);
  assert.deepEqual(billed.lines.map(function (line) { return line.gstPercent; }), [5, 12]);
});

test('#1002 SAVE10 reduces the taxable amount before GST', function () {
  var order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [{ name: 'Tea', price: 300, qty: 2, hsn: '0902', gstRate: 18 }]
  };

  var figures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assertFigures(figures, {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
  assertFigures(billed, {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
  assertInvoiceRows(figures, [{ gstPercent: 18, line: 600, lineTax: 97.2 }]);
});

test('#1004 invoice applies the SAVE10 cap on 2240', function () {
  var order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Rice', price: 112, qty: 20, hsn: '1006', gstRate: 5 }]
  };

  var figures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);

  assertFigures(figures, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
  assertFigures(billed, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
  assertInvoiceRows(figures, [{ gstPercent: 5, line: 2240, lineTax: 104.5 }]);
});

test('CURRENT BEHAVIOUR: #1008 all-18% order without a coupon matches checkout', function () {
  var order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 100, qty: 2, hsn: '0902' },
      { name: 'Coffee', price: 150, qty: 1, hsn: '0901', gstRate: 18 }
    ]
  };

  var figures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(order.items, order.coupon);
  var expected = {
    subtotal: 350, discount: 0, tax: 63, cgst: 31.5, sgst: 31.5, total: 413
  };

  assertFigures(figures, expected);
  assertFigures(billed, expected);
  assertInvoiceRows(figures, [
    { gstPercent: 18, line: 200, lineTax: 36 },
    { gstPercent: 18, line: 150, lineTax: 27 }
  ]);
});


test('invoice matches checkout for mixed HSN slabs and a capped SAVE10 discount', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 100, qty: 20, hsn: '1006' },
      { name: 'Ghee', price: 240, qty: 1, hsn: '0405' }
    ]
  };

  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);
  var expected = {
    subtotal: 2240, discount: 150, tax: 120.17, cgst: 60.09, sgst: 60.08, total: 2210.17
  };

  assertFigures(billed, expected);
  assertFigures(figures, expected);
  assertInvoiceRows(figures, [
    { gstPercent: 5, line: 2000, lineTax: 93.3 },
    { gstPercent: 12, line: 240, lineTax: 26.87 }
  ]);
});
