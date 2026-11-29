// Checkpoint 3 — characterization tests for Ticket #1.
// The invoice generator must reproduce, to the paise, the figures the
// customer was actually billed at checkout (lib/pricing.computeTotals,
// used by routes/orders.js) and the totals recorded in the order ledger.
var test = require('node:test');
var assert = require('node:assert');

var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var db = require('../data/db.json');

var orders = db.orders || [];

test('seeded orders exist for reconciliation', function () {
  assert.ok(orders.length >= 8, 'expected the 8 seeded orders');
});

orders.forEach(function (order) {
  test('invoice matches checkout + ledger for order #' + order.id, function () {
    var billed = pricing.computeTotals(order.items || [], order.coupon || '');
    var inv = invoice.computeInvoiceFigures(order);

    assert.strictEqual(inv.subtotal, billed.subtotal, 'subtotal');
    assert.strictEqual(inv.discount, billed.discount, 'discount');
    assert.strictEqual(inv.tax, billed.tax, 'GST');
    assert.strictEqual(inv.cgst, billed.cgst, 'CGST');
    assert.strictEqual(inv.sgst, billed.sgst, 'SGST');
    assert.strictEqual(inv.total, billed.total, 'total vs checkout');
    assert.strictEqual(inv.total, Number(order.total), 'total vs ledger');
  });
});

test('invoice uses HSN slab rates, not the 18% default (order #1002: 5% items)', function () {
  var order = orders.filter(function (o) { return o.id === 1002; })[0];
  var inv = invoice.computeInvoiceFigures(order);
  inv.rows.forEach(function (r) {
    assert.strictEqual(r.gstPercent, 5, r.name + ' should be in the 5% HSN slab');
  });
  assert.strictEqual(inv.tax, 45.90);
  assert.strictEqual(inv.total, 963.90);
});

test('invoice honours the SAVE10 max-discount cap of Rs.150 (order #1004)', function () {
  var order = orders.filter(function (o) { return o.id === 1004; })[0];
  var inv = invoice.computeInvoiceFigures(order);
  assert.strictEqual(inv.discount, 150);
  assert.strictEqual(inv.total, 2194.50);
});

test('coupon discount is computed on the pre-tax subtotal, never on tax', function () {
  var order = orders.filter(function (o) { return o.id === 1002; })[0];
  var inv = invoice.computeInvoiceFigures(order);
  // 10% of the Rs.1,020 subtotal = Rs.102 (buggy code charged 10% of subtotal+GST)
  assert.strictEqual(inv.discount, 102);
});

test('GST is charged on the post-discount taxable value', function () {
  var order = orders.filter(function (o) { return o.id === 1004; })[0];
  var inv = invoice.computeInvoiceFigures(order);
  // (2240 - 150) * 5% = 104.50
  assert.strictEqual(inv.tax, 104.50);
});
