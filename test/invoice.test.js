var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function order(id, items, coupon) {
  return { id: id, items: items, coupon: coupon || '' };
}

function assertInvoiceMatchesCheckout(sample, expected) {
  var actual = invoice.computeInvoiceFigures(sample);
  var checkout = pricing.computeTotals(sample.items, sample.coupon);

  assert.deepEqual(
    { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, cgst: actual.cgst, sgst: actual.sgst, total: actual.total },
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total }
  );
  assert.deepEqual(
    actual.rows.map(function (row) { return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax }; }),
    checkout.lines.map(function (line) { return { gstPercent: line.gstPercent, line: line.gross, lineTax: line.tax }; })
  );
  assert.deepEqual(
    { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, total: actual.total },
    expected
  );
}

test('Ticket 1: #1001 invoice uses the 5% and 12% item slabs', function () {
  var sample = order(1001, [
    { name: 'Rice', sku: 'GRA-001', hsn: '1006', gstRate: null, price: 100, qty: 1 },
    { name: 'Ghee', sku: 'DRY-001', hsn: '0405', gstRate: null, price: 100, qty: 1 }
  ]);
  assertInvoiceMatchesCheckout(sample, { subtotal: 200, discount: 0, tax: 17, total: 217 });
});

test('Ticket 1: #1002 applies SAVE10 to subtotal before tax', function () {
  var sample = order(1002, [
    { name: 'Rice', sku: 'GRA-001', hsn: '1006', gstRate: null, price: 1020, qty: 1 }
  ], 'SAVE10');
  assertInvoiceMatchesCheckout(sample, { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 });
});

test('Ticket 1: #1004 honors the SAVE10 discount cap', function () {
  var sample = order(1004, [
    { name: 'Rice', sku: 'GRA-001', hsn: '1006', gstRate: null, price: 2240, qty: 1 }
  ], 'SAVE10');
  assertInvoiceMatchesCheckout(sample, { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 });
});

test('Ticket 1: #1008 remains aligned on the 18% slab', function () {
  var sample = order(1008, [
    { name: 'Tea', sku: 'TEA-001', hsn: '0902', gstRate: null, price: 500, qty: 1 }
  ]);
  assertInvoiceMatchesCheckout(sample, { subtotal: 500, discount: 0, tax: 90, total: 590 });
});
