var assert = require('node:assert/strict');
var test = require('node:test');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var db = require('../data/db.json');

test('invoice uses order pricing for HSN slabs, coupon discount, and GST', function () {
  var order = db.orders.find(function (item) {
    return item.id === 1002;
  });

  assert.ok(order, 'Order #1002 should exist as the regression fixture');

  var expected = pricing.computeTotals(order.items, order.coupon);
  var actual = invoice.computeInvoiceFigures(order);

  assert.equal(order.subtotal, 1020);
  assert.equal(order.discount, 102);
  assert.equal(order.tax, 45.9);
  assert.equal(order.total, 963.9);
  assert.equal(actual.subtotal, 1020);
  assert.equal(actual.discount, 102);
  assert.equal(actual.tax, 45.9);
  assert.equal(actual.total, 963.9);
  assert.deepEqual(actual.rows.map(function (row) {
    return { hsn: row.hsn, gstPercent: row.gstPercent, lineTax: row.lineTax };
  }), [
    { hsn: '1006', gstPercent: 5, lineTax: 28.8 },
    { hsn: '1512', gstPercent: 5, lineTax: 17.1 }
  ]);
  assert.equal(actual.cgst, expected.cgst);
  assert.equal(actual.sgst, expected.sgst);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
});
