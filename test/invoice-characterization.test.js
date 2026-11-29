var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice uses HSN GST slabs and the billed coupon calculation for HSN-only line items', function () {
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 },
    { id: 4, name: 'Oil', hsn: '1512', price: 190, qty: 2 }
  ];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var printed = invoice.computeInvoiceFigures({ items: items, coupon: 'SAVE10' });

  assert.deepEqual(billed, {
    subtotal: 1020,
    discount: 102,
    taxable: 918,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    lines: [
      { id: 1, name: 'Rice', hsn: '1006', gstPercent: 5, gross: 640, discount: 64, taxable: 576, tax: 28.8, net: 604.8 },
      { id: 4, name: 'Oil', hsn: '1512', gstPercent: 5, gross: 380, discount: 38, taxable: 342, tax: 17.1, net: 359.1 }
    ]
  });
  assert.equal(printed.discount, billed.discount);
  assert.equal(printed.tax, billed.tax);
  assert.equal(printed.total, billed.total);
});

test('invoice applies percentage coupons before tax and honors their cap', function () {
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 10000, qty: 1 }
  ];
  var billed = pricing.computeTotals(items, 'WHOLESALE15');
  var printed = invoice.computeInvoiceFigures({ items: items, coupon: 'WHOLESALE15' });

  assert.equal(billed.discount, 400);
  assert.equal(billed.tax, 480);
  assert.equal(billed.total, 10080);
  assert.equal(printed.discount, 400);
  assert.equal(printed.tax, 480);
  assert.equal(printed.total, 10080);
});

test('invoice honors an explicit line gstRate', function () {
  var figures = invoice.computeInvoiceFigures({
    items: [{ name: 'Rice', hsn: '1006', gstRate: 5, price: 100, qty: 1 }],
    coupon: ''
  });

  assert.equal(figures.tax, 5);
  assert.equal(figures.total, 105);
  assert.equal(figures.rows[0].gstPercent, 5);
});
