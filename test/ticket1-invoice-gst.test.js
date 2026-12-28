// Ticket #1 — invoice total and GST breakdown must match what the customer was billed.
// Run: npm test  (node --test)

var test = require('node:test');
var assert = require('node:assert');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');
var reports = require('../lib/reports');
var store = require('../lib/store');

var items = [
  // HSN 1508 groundnut oil = 5% slab, HSN 0405 ghee = 12% slab
  { id: 5, sku: 'DRY-005', name: 'Groundnut Oil 1L', hsn: '1508', price: 150, qty: 10 },
  { id: 6, sku: 'DRY-006', name: 'A2 Gir Cow Ghee 500ml', hsn: '0405', price: 950, qty: 1 }
];

test('invoice matches the ledger figures of a coupon order', function () {
  var billed = pricing.computeTotals(items, 'SAVE10');
  var inv = invoice.computeInvoiceFigures({ id: 1, coupon: 'SAVE10', items: items });

  assert.strictEqual(inv.subtotal, billed.subtotal);
  assert.strictEqual(inv.discount, billed.discount, 'coupon maxDiscount cap must be honoured');
  assert.strictEqual(inv.tax, billed.tax, 'GST uses the HSN slab on the post-discount value');
  assert.strictEqual(inv.total, billed.total);
});

test('invoice uses the HSN slab instead of the 18% default', function () {
  var inv = invoice.computeInvoiceFigures({
    id: 2,
    coupon: '',
    items: [{ id: 5, sku: 'DRY-005', name: 'Groundnut Oil 1L', hsn: '1508', price: 100, qty: 2 }]
  });
  assert.strictEqual(inv.rows[0].gstPercent, 5);
  assert.strictEqual(inv.tax, 10);
  assert.strictEqual(inv.total, 210);
});

test('invoice does not discount with an expired coupon', function () {
  var tea = [{ id: 8, sku: 'TEA-1', name: 'Packaged Tea', hsn: '0902', price: 200, qty: 10 }];
  var billed = pricing.computeTotals(tea, 'DIWALI20'); // inactive coupon
  var inv = invoice.computeInvoiceFigures({ id: 3, coupon: 'DIWALI20', items: tea });
  assert.strictEqual(inv.discount, billed.discount);
  assert.strictEqual(inv.total, billed.total);
});

test('the shipped order book reconciles (GST audit tab)', function () {
  var recon = reports.getGstReconciliation(store.read());
  var bad = recon.rows.filter(function (r) {
    return !r.matched;
  }).map(function (r) {
    return '#' + r.orderId + ' delta ' + r.delta;
  });
  assert.deepStrictEqual(bad, []);
  assert.strictEqual(recon.mismatchCount, 0);
});