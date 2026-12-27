var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice applies HSN rates and SAVE10 before GST', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { id: 2, name: 'Oil', hsn: '1512', price: 190, qty: 2 }
    ]
  };
  var result = invoice.computeInvoiceFigures(order);
  assert.equal(result.subtotal, 1020);
  assert.equal(result.discount, 102);
  assert.equal(result.tax, 45.9);
  assert.equal(result.total, 963.9);
  assert.deepEqual(result.rows.map(function (r) { return r.gstPercent; }), [5, 5]);
  assert.equal(result.rows[0].lineTax, 28.8);
  assert.equal(result.cgst + result.sgst, result.tax);
});

test('invoice respects the coupon cap', function () {
  var result = invoice.computeInvoiceFigures({
    coupon: 'SAVE10',
    items: [{ name: 'Oil', hsn: '1508', price: 1120, qty: 2 }]
  });
  assert.equal(result.discount, 150);
  assert.equal(result.tax, 104.5);
  assert.equal(result.total, 2194.5);
});

test('invoice uses mixed HSN slabs without a coupon', function () {
  var result = invoice.computeInvoiceFigures({
    items: [
      { name: 'Rice', hsn: '1006', price: 100, qty: 1 },
      { name: 'Ghee', hsn: '0405', price: 100, qty: 1 },
      { name: 'Tea', hsn: '0902', price: 100, qty: 1 }
    ]
  });
  assert.deepEqual(result.rows.map(function (r) { return r.gstPercent; }), [5, 12, 18]);
  assert.deepEqual(result.rows.map(function (r) { return r.lineTax; }), [5, 12, 18]);
  assert.equal(result.tax, 35);
  assert.equal(result.total, 335);
});

test('invoice follows checkout rounding and flat coupons', function () {
  var order = {
    coupon: 'FLAT50',
    items: [
      { name: 'Rice', hsn: '1006', price: 301.25, qty: 1 },
      { name: 'Ghee', hsn: '0405', price: 199.75, qty: 1 }
    ]
  };
  var result = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);
  assert.equal(result.discount, 50);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(result[key], checkout[key], key);
  });
});
