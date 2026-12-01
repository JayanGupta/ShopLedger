var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function assertFigures(order, expectedInvoice, expectedCheckout, expectedRows) {
  var printed = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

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

  assert.deepEqual(summary(printed), expectedInvoice);
  assert.deepEqual(summary(checkout), expectedCheckout);
  assert.deepEqual(printed.rows.map(function (row) {
    return { hsn: row.hsn, gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
  }), expectedRows);
}

// Saved-line fixtures leave the optional gstRate override unset.
test('#1001 invoice uses the 5% and 12% HSN slabs', function () {
  var expected = { subtotal: 610, discount: 0, tax: 50.10, cgst: 25.05, sgst: 25.05, total: 660.10 };
  assertFigures({
    coupon: '',
    items: [
      { name: 'Dal', price: 165, qty: 2, hsn: '0713', gstRate: undefined },
      { name: 'Ghee', price: 140, qty: 2, hsn: '0405', gstRate: undefined }
    ]
  }, expected, expected, [
    { hsn: '0713', gstPercent: 5, line: 330, lineTax: 16.50 },
    { hsn: '0405', gstPercent: 12, line: 280, lineTax: 33.60 }
  ]);
});

test('#1002 invoice applies SAVE10 before GST', function () {
  var expected = { subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90 };
  assertFigures({
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
      { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512', gstRate: undefined }
    ]
  }, expected, expected, [
    { hsn: '1006', gstPercent: 5, line: 640, lineTax: 28.80 },
    { hsn: '1512', gstPercent: 5, line: 380, lineTax: 17.10 }
  ]);
});

test('#1004 invoice caps SAVE10 at 150 before GST', function () {
  var expected = { subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50 };
  assertFigures({
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508', gstRate: undefined }
    ]
  }, expected, expected, [
    { hsn: '1508', gstPercent: 5, line: 2240, lineTax: 104.50 }
  ]);
});

test('#1008 invoice and checkout agree for 18% items without a coupon', function () {
  var expected = { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 };
  assertFigures({
    coupon: '',
    items: [
      { name: 'Tea', price: 140, qty: 1, hsn: '0902', gstRate: undefined },
      { name: 'Syrup', price: 180, qty: 2, hsn: '2106', gstRate: undefined }
    ]
  }, expected, expected, [
    { hsn: '0902', gstPercent: 18, line: 140, lineTax: 25.20 },
    { hsn: '2106', gstPercent: 18, line: 360, lineTax: 64.80 }
  ]);
});

test('invoice matches checkout for mixed HSN slabs and capped SAVE10', function () {
  var expected = {
    subtotal: 2400, discount: 150, tax: 165, cgst: 82.50, sgst: 82.50, total: 2415
  };

  assertFigures({
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 800, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 800, qty: 1, hsn: '0405' }
    ]
  }, expected, expected, [
    { hsn: '1006', gstPercent: 5, line: 1600, lineTax: 75 },
    { hsn: '0405', gstPercent: 12, line: 800, lineTax: 90 }
  ]);
});
