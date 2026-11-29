var assert = require('node:assert/strict');
var test = require('node:test');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var config = require('../config');

test('invoice matches checkout with mixed HSN slabs and a capped pre-tax coupon', function () {
  var items = [
    { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 1000, qty: 1 },
    { id: 2, sku: 'GHEE', name: 'Ghee', hsn: '0405', price: 500, qty: 1 },
    { id: 3, sku: 'TEA', name: 'Tea', hsn: '0902', price: 500, qty: 1 }
  ];
  var billed = pricing.computeTotals(items, 'SAVE10');
  var order = {
    id: 1001,
    items: items,
    coupon: 'SAVE10',
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  };
  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    [figures.subtotal, figures.discount, figures.tax, figures.total],
    [2000, 150, 185, 2035]
  );
  assert.deepEqual(
    figures.rows.map(function (row) { return [row.hsn, row.gstPercent, row.lineTax]; }),
    [['1006', 5, 46.25], ['0405', 12, 55.5], ['0902', 18, 83.25]]
  );
  assert.deepEqual([figures.cgst, figures.sgst], [billed.cgst, billed.sgst]);
  assert.equal(figures.total, order.total);

  var html = invoice.render(order);
  assert.match(html, /₹925\.00<\/td><td class="r">5%<\/td><td class="r">₹46\.25/);
  assert.match(html, /Invoice Total<\/td><td[^>]*>₹2035\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);

  var coupon = config.coupons.SAVE10;
  var wasActive = coupon.active;
  coupon.active = false;
  try {
    assert.deepEqual(invoice.computeInvoiceFigures(order), figures);
  } finally {
    coupon.active = wasActive;
  }
});
