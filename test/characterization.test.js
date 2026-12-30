var test = require('node:test');
var assert = require('node:assert/strict');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

test('checkout apportions FLAT50 across mixed GST slabs', function () {
  var totals = pricing.computeTotals([
    { price: 260, qty: 1, hsn: '0405' },
    { price: 140, qty: 1, hsn: '0902' }
  ], 'FLAT50');
  assert.deepEqual(totals.lines.map(function (line) {
    return [line.discount, line.taxable, line.gstPercent, line.tax];
  }), [[32.5, 227.5, 12, 27.3], [17.5, 122.5, 18, 22.05]]);
  assert.deepEqual([totals.tax, totals.cgst, totals.sgst, totals.total],
    [49.35, 24.68, 24.67, 399.35]);
});

test('unknown HSN defaults to 18% and preserves invoice row fields', function () {
  var order = { items: [{ name: 'A', price: 50, qty: 2 }] };
  assert.deepEqual(invoice.computeInvoiceFigures(order), {
    subtotal: 100, discount: 0, tax: 18, cgst: 9, sgst: 9, total: 118,
    rows: [{ name: 'A', price: 50, qty: 2, sku: '-', hsn: '-',
      gstPercent: 18, line: 100, lineTax: 18 }]
  });
});

test('invoice escapes names and warns on a one-paise total difference', function () {
  var order = { id: 1, items: [{ name: 'A&B', price: 100, qty: 1 }], total: 118 };
  var html = invoice.render(order);
  assert.match(html, /A&amp;B/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  order.total = 117.99;
  assert.match(invoice.render(order), /Accountant Reconciliation Notice/);
});

test('audit detects tax-only differences and skips cancelled orders', function () {
  var order = { items: [{ price: 100, qty: 1 }], subtotal: 100,
    discount: 0, tax: 17.99, total: 118 };
  var result = reports.getGstReconciliation({ orders: [order, { status: 'cancelled' }] });
  assert.deepEqual([result.totalChecked, result.mismatchCount, result.totalDelta], [1, 1, 0]);
});
