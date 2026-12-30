var test = require('node:test');
var assert = require('node:assert/strict');
var config = require('../config');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');

// Recorded prices and figures for #1002, independent of the live database.
var order = {
  id: 1002, coupon: 'SAVE10', subtotal: 1020, discount: 102, tax: 45.9, total: 963.9,
  items: [
    { name: 'Rice', hsn: '1006', price: 640, qty: 1 },
    { name: 'Oil', hsn: '1512', price: 190, qty: 2 }
  ]
};

test('expiring SAVE10 changes checkout but leaves invoice #1002 at 963.90', function (t) {
  var active = config.coupons.SAVE10.active;
  t.after(function () { config.coupons.SAVE10.active = active; });
  var before = invoice.computeInvoiceFigures(order);
  assert.equal(before.total, 963.9);
  config.coupons.SAVE10.active = false;
  assert.equal(pricing.computeTotals(order.items, order.coupon).total, 1071);
  var after = invoice.computeInvoiceFigures(order);
  assert.equal(after.total, 963.9);
  assert.deepEqual(after, before);
  assert.deepEqual([after.subtotal, after.discount, after.tax], [1020, 102, 45.9]);
  assert.match(invoice.render(order), /Invoice Total<\/td><td class="r">₹963\.90/);
});

test('changing slabs and coupon values cannot rewrite saved figures or fill missing GST', function (t) {
  var tax = config.tax;
  var coupons = config.coupons;
  t.after(function () { config.tax = tax; config.coupons = coupons; });
  var html = invoice.render(order);
  config.tax = { defaultRate: 0.3, hsnSlabs: { '1006': 12, '1512': 18 } };
  config.coupons = { SAVE10: { type: 'flat', value: 1, active: true } };
  assert.equal(invoice.render(order), html);
  assert.match(html, /Line GST details unavailable/);
  var f = invoice.computeInvoiceFigures(order);
  assert.equal(f.rows[0].lineTax, null);
  assert.equal(f.rows[0].gstPercent, null);
  assert.equal(f.cgst, null);
  assert.equal(f.sgst, null);
});

test('saved zero rates, line taxes and tax split take precedence over current rules', function () {
  var saved = {
    items: [{ price: 100, qty: 1, hsn: '1006', gstPercent: 0, lineTax: 0 },
      { price: 100, qty: 1, hsn: '1006', gstRate: 0.12, lineTax: 12 }],
    subtotal: 200, discount: 0, tax: 12, total: 212, cgst: 6, sgst: 6
  };
  var f = invoice.computeInvoiceFigures(saved);
  assert.deepEqual(f.rows.map(function (r) { return [r.gstPercent, r.lineTax]; }), [[0, 0], [12, 12]]);
  assert.deepEqual([f.cgst, f.sgst], [6, 6]);
  assert.doesNotMatch(invoice.render(saved), /Line GST details unavailable/);
});

test('inconsistent saved tax is flagged without rewriting the invoice', function () {
  var damaged = Object.assign({}, order, { tax: 46 });
  assert.equal(invoice.computeInvoiceFigures(damaged).tax, 46);
  assert.equal(reports.getGstReconciliation({ orders: [damaged] }).mismatchCount, 1);
  assert.match(invoice.render(damaged), /Accountant Reconciliation Notice/);
});

test('a partial record retains its total and flags missing amounts', function () {
  var partial = { items: order.items, total: 963.9 };
  assert.equal(invoice.computeInvoiceFigures(partial).total, 963.9);
  partial.date = '05/01/2022';
  var html = invoice.render(partial);
  assert.match(html, /Invoice Total<\/td><td class="r">₹963\.90/);
  assert.match(html, /Line GST details unavailable/);
  assert.match(html, /Accountant Reconciliation Notice/);
});

test('audit checks recorded line tax even when the order totals balance', function () {
  var saved = Object.assign({}, order, { items: [
    Object.assign({}, order.items[0], { gstPercent: 5, lineTax: 28.8 }),
    Object.assign({}, order.items[1], { gstPercent: 5, lineTax: 17.11 })
  ] });
  assert.equal(reports.getGstReconciliation({ orders: [saved] }).mismatchCount, 1);
});
