var assert = require('node:assert/strict');
var test = require('node:test');
var invoice = require('../lib/invoice');

test('invoice applies a coupon across mixed HSN tax slabs', function () {
  var result = invoice.computeInvoiceFigures({
    items: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', price: 640, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 190, qty: 2 }
    ],
    coupon: 'SAVE10'
  });

  assert.equal(result.subtotal, 1020);
  assert.equal(result.discount, 102);
  assert.equal(result.tax, 69.84);
  assert.equal(result.cgst, 34.92);
  assert.equal(result.sgst, 34.92);
  assert.equal(result.total, 987.84);
  assert.deepEqual(result.rows.map(function (row) { return row.gstPercent; }), [5, 12]);
  assert.deepEqual(result.rows.map(function (row) { return row.lineTax; }), [28.8, 41.04]);
});

test('invoice respects a percentage coupon maximum discount', function () {
  var result = invoice.computeInvoiceFigures({
    items: [{ name: 'Groundnut oil', sku: 'OIL', hsn: '1508', price: 1120, qty: 2 }],
    coupon: 'SAVE10'
  });

  assert.equal(result.subtotal, 2240);
  assert.equal(result.discount, 150);
  assert.equal(result.tax, 104.5);
  assert.equal(result.total, 2194.5);
});

test('invoice rounds each line tax before summing and splitting GST', function () {
  var result = invoice.computeInvoiceFigures({
    items: [
      { name: 'Rice sample A', hsn: '1006', price: 0.1, qty: 1 },
      { name: 'Rice sample B', hsn: '1006', price: 0.1, qty: 1 },
      { name: 'Rice sample C', hsn: '1006', price: 0.1, qty: 1 }
    ]
  });

  assert.equal(result.tax, 0.03);
  assert.equal(result.cgst, 0.02);
  assert.equal(result.sgst, 0.01);
  assert.equal(result.total, 0.33);
});
