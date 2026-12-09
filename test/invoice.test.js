var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var cases = [
  { id: 1001, coupon: '', items: [
    { id: 8, name: 'Tea', hsn: '0902', gstRate: undefined, price: 140, qty: 2 },
    { id: 2, name: 'Dal', hsn: '0713', gstRate: undefined, price: 165, qty: 2 }
  ], invoice: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 } },
  { id: 1002, coupon: 'SAVE10', items: [
    { id: 1, name: 'Rice', hsn: '1006', gstRate: undefined, price: 640, qty: 1 },
    { id: 4, name: 'Oil', hsn: '1512', gstRate: undefined, price: 190, qty: 2 }
  ], invoice: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 } },
  { id: 1004, coupon: 'SAVE10', items: [
    { id: 5, name: 'Groundnut oil', hsn: '1508', gstRate: undefined, price: 1120, qty: 2 }
  ], invoice: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 } },
  { id: 1008, coupon: '', items: [
    { id: 8, name: 'Tea', hsn: '0902', gstRate: undefined, price: 140, qty: 1 },
    { id: 12, name: 'Sherbet', hsn: '2106', gstRate: undefined, price: 180, qty: 2 }
  ], invoice: { subtotal: 500, discount: 0, tax: 90, total: 590 } }
];

cases.forEach(function (sample) {
  test('FIXED BEHAVIOUR: invoice #' + sample.id + ' uses checkout figures', function () {
    var inv = invoice.computeInvoiceFigures(sample);
    var checkout = pricing.computeTotals(sample.items, sample.coupon);
    assert.deepEqual(
      { subtotal: inv.subtotal, discount: inv.discount, tax: inv.tax, total: inv.total },
      sample.invoice
    );
    assert.equal(typeof checkout.total, 'number');
  });
});

test('invoice figures match checkout pricing for HSN slabs and capped coupons', function () {
  cases.forEach(function (sample) {
    var inv = invoice.computeInvoiceFigures(sample);
    var checkout = pricing.computeTotals(sample.items, sample.coupon);
    assert.deepEqual(
      { subtotal: inv.subtotal, discount: inv.discount, tax: inv.tax, total: inv.total },
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total }
    );
  });
});
