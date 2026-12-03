var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
test('invoice agrees with checkout for mixed GST and capped coupons', function () {
  var items = [{ price: 2400, qty: 1, hsn: '1006' }, { price: 100, qty: 1, hsn: '0405' },
    { price: 100, qty: 1, hsn: '0902' }];
  ['', 'SAVE10'].forEach(function (coupon) {
    var billed = pricing.computeTotals(items, coupon);
    assert.equal(billed.discount, coupon ? 150 : 0);
    var figures = invoice.computeInvoiceFigures({ items: items, coupon: coupon });
    ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
      assert.equal(figures[key], billed[key], key);
    });
    assert.deepEqual(figures.rows.map(row => row.lineTax), billed.lines.map(line => line.tax));
    var html = invoice.render({ items: items, coupon: coupon, total: billed.total });
    assert.match(html, /Invoice Total/);
    assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  });
});

test('historical invoice preserves billed figures after pricing rules change', function () {
  var config = require('../config');
  var items = [{ price: 2400, qty: 1, hsn: '1006' }];
  var order = Object.assign({ items: items, coupon: 'SAVE10' }, pricing.computeTotals(items, 'SAVE10'));
  var original = config.tax.hsnSlabs['1006'];
  var cap = config.coupons.SAVE10.maxDiscount;
  try {
    config.tax.hsnSlabs['1006'] = 12;
    config.coupons.SAVE10.maxDiscount = 100;
    var figures = invoice.computeInvoiceFigures(order);
    ['subtotal', 'discount', 'tax', 'total'].forEach(function (key) {
      assert.equal(figures[key], order[key], key);
    });
    assert.equal(figures.rows[0].lineTax, null);
    assert.equal(figures.cgst, null);
    assert.equal(figures.sgst, null);
    assert.match(invoice.render(order), /historical line-level GST is unavailable/i);
  } finally {
    config.tax.hsnSlabs['1006'] = original;
    config.coupons.SAVE10.maxDiscount = cap;
  }
});
