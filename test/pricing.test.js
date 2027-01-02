var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var tax = require('../lib/tax');
var coupons = require('../lib/coupons');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');
var config = require('../config');

test('empty preview has zero totals and no lines', function () {
  assert.deepEqual(pricing.computeTotals([], 'WELCOME'), {
    subtotal: 0, discount: 0, taxable: 0, tax: 0, cgst: 0, sgst: 0, total: 0, lines: []
  });
});

test('HSN prefix, unknown slab and explicit rates including zero', function () {
  assert.equal(tax.getRateForItem({ hsn: '10063090' }), 0.05);
  assert.equal(tax.getRateForItem({ hsn: '0405' }), 0.12);
  assert.equal(tax.getRateForItem({ hsn: '9999' }), 0.18);
  assert.equal(tax.getRateForItem(null), 0.18);
  [12, '12', 0.12].forEach(function (rate) {
    assert.equal(tax.getSlabPercent({ hsn: '1006', gstRate: rate }), 12);
  });
  assert.equal(tax.getRateForItem({ gstRate: 0 }), 0);
  assert.equal(tax.getRateForItem({ gstRate: Infinity, hsn: '1006' }), 0.05);
});

test('odd paise split preserves total GST', function () {
  assert.deepEqual(tax.splitCgstSgst('1.01'), { cgst: 0.51, sgst: 0.5 });
});

test('coupon normalization, inclusive minimum and inactive codes', function () {
  assert.deepEqual(coupons.validate(' ', 0), { valid: true, code: '', discount: 0 });
  assert.equal(coupons.validate(' save10 ', 500).discount, 50);
  assert.equal(coupons.validate('SAVE10', 499.99).valid, false);
  assert.equal(coupons.validate('FLAT50', 300).discount, 50);
  ['DIWALI20', 'UNKNOWN'].forEach(function (code) {
    assert.equal(coupons.validate(code, 5000).valid, false);
    assert.equal(pricing.discount(5000, code), 0);
    assert.equal(coupons.listActive().some(function (c) { return c.code === code; }), false);
  });
});

test('percent and flat discounts respect caps including zero and never exceed subtotal', function (t) {
  assert.equal(pricing.discount(5000, 'WHOLESALE15'), 400);
  assert.equal(pricing.discount(5000, 'WELCOME'), 100);
  config.coupons.TEST = { type: 'flat', value: 10, maxDiscount: 0 };
  t.after(function () { delete config.coupons.TEST; });
  assert.equal(pricing.discount(20, 'TEST'), 0);
  config.coupons.TEST.maxDiscount = 5;
  assert.equal(pricing.discount(20, 'TEST'), 5);
  assert.equal(pricing.discount(2, 'TEST'), 2);
});

test('mixed GST slabs use post-cap proportional taxable values on printed invoice', function () {
  var order = { id: 7, coupon: 'SAVE10', total: 2035, customer: '<Shop>', items: [
    { price: '500', qty: '2', hsn: '1006' },
    { price: 500, qty: 1, hsn: '0405' },
    { price: 500, qty: 1, hsn: '0902' }
  ] };
  var inv = invoice.computeInvoiceFigures(order);
  assert.equal(inv.discount, 150);
  assert.deepEqual(inv.rows.map(function (r) { return r.lineTax; }), [46.25, 55.5, 83.25]);
  assert.equal(inv.total, order.total);
  var html = invoice.render(order);
  assert.match(html, /&lt;Shop&gt;/);
  assert.match(html, /₹2035.00/);
  assert.doesNotMatch(html, /Reconciliation Notice/);
});

test('rounding three equal shares leaves no unallocated paise', function () {
  var item = { price: 100, qty: 1, hsn: '1006' };
  var result = pricing.computeTotals([item, item, item], 'FLAT50');
  assert.deepEqual(result.lines.map(function (l) { return l.discount; }), [16.67, 16.66, 16.67]);
  var sum = result.lines.reduce(function (s, l) { return s + l.net; }, 0);
  assert.equal(pricing.round2(sum), result.total);
  assert.equal(pricing.round2(1.005), 1.01);
});

test('reconciliation flags tax-only drift and ignores cancelled invoices', function () {
  var db = { orders: [
    { items: [{ price: 100, qty: 1 }], subtotal: 100, discount: 0, tax: 17.99, total: 118 },
    { status: 'cancelled', total: 20 }
  ] };
  var summary = reports.getDashboardSummary(db);
  assert.equal(summary.grossRevenue, 118);
  assert.equal(summary.reconciliationMismatchCount, 1);
  assert.equal(summary.cancelledCount, 1);
});
