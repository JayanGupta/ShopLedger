var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var cases = [
  {
    name: 'mixed 5% and 12% slabs without coupon',
    items: [{ id: 2, name: 'Dal', hsn: '0713', price: 165, qty: 2 }, { id: 7, name: 'Butter', hsn: '0405', price: 260, qty: 1 }],
    coupon: '', invoice: [590, 0, 47.7, 637.7, [5, 12]], checkout: [590, 0, 47.7, 637.7]
  },
  {
    name: 'SAVE10 without reaching the cap',
    items: [{ id: 1, name: 'Rice', hsn: '1006', price: 640, qty: 1 }, { id: 4, name: 'Oil', hsn: '1512', price: 190, qty: 2 }],
    coupon: 'SAVE10', invoice: [1020, 102, 45.9, 963.9, [5, 5]], checkout: [1020, 102, 45.9, 963.9]
  },
  {
    name: 'SAVE10 above the discount cap',
    items: [{ id: 5, name: 'Oil', hsn: '1508', price: 1120, qty: 2 }],
    coupon: 'SAVE10', invoice: [2240, 150, 104.5, 2194.5, [5]], checkout: [2240, 150, 104.5, 2194.5]
  },
  {
    name: '18% items without coupon',
    items: [{ id: 8, name: 'Tea', hsn: '0902', price: 140, qty: 1 }, { id: 12, name: 'Sherbet', hsn: '2106', price: 180, qty: 2 }],
    coupon: '', invoice: [500, 0, 90, 590, [18, 18]], checkout: [500, 0, 90, 590]
  }
];

cases.forEach(function (example) {
  test('CURRENT BEHAVIOUR: ' + example.name, function () {
    var figures = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
    var totals = pricing.computeTotals(example.items, example.coupon);
    assert.deepEqual([figures.subtotal, figures.discount, figures.tax, figures.total, figures.rows.map(function (row) { return row.gstPercent; })], example.invoice);
    assert.deepEqual([totals.subtotal, totals.discount, totals.tax, totals.total], example.checkout);
    assert.equal(figures.cgst + figures.sgst, figures.tax);
  });
});

test('invoice matches checkout totals and per-line GST after discount', function () {
  cases.forEach(function (example) {
    var figures = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
    var totals = pricing.computeTotals(example.items, example.coupon);
    assert.deepEqual(
      [figures.subtotal, figures.discount, figures.tax, figures.cgst, figures.sgst, figures.total],
      [totals.subtotal, totals.discount, totals.tax, totals.cgst, totals.sgst, totals.total],
      example.name
    );
    assert.deepEqual(figures.rows.map(function (row) { return [row.gstPercent, row.lineTax]; }),
      totals.lines.map(function (line) { return [line.gstPercent, line.tax]; }), example.name);
  });
});
