var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

var cases = [
  {
    name: '#1001 mixed HSN slabs without coupon',
    items: [
      { name: 'Dal', price: 165, qty: 2, hsn: '0713' },
      { name: 'Butter', price: 260, qty: 1, hsn: '0405' }
    ],
    coupon: '',
    invoice: { subtotal: 590, discount: 0, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7, rates: [5, 12] },
    checkout: { subtotal: 590, discount: 0, tax: 47.7, total: 637.7 }
  },
  {
    name: '#1002 SAVE10 on mixed items',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Oil', price: 190, qty: 2, hsn: '1512' }
    ],
    coupon: 'SAVE10',
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: '#1004 SAVE10 above the discount cap',
    items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }],
    coupon: 'SAVE10',
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: '#1008 all 18% without coupon',
    items: [
      { name: 'Tea', price: 140, qty: 1, hsn: '0902' },
      { name: 'Syrup', price: 180, qty: 2, hsn: '2106' }
    ],
    coupon: '',
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18, 18] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

cases.forEach(function (example) {
  test('CURRENT BEHAVIOUR: ' + example.name, function () {
    var figures = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
    var checkout = pricing.computeTotals(example.items, example.coupon);
    assert.deepEqual({
      subtotal: figures.subtotal, discount: figures.discount, tax: figures.tax,
      cgst: figures.cgst, sgst: figures.sgst, total: figures.total,
      rates: figures.rows.map(function (row) { return row.gstPercent; })
    }, example.invoice);
    assert.deepEqual({
      subtotal: checkout.subtotal, discount: checkout.discount,
      tax: checkout.tax, total: checkout.total
    }, example.checkout);
  });
});

cases.forEach(function (example) {
  test('Invoice matches checkout: ' + example.name, function () {
    var figures = invoice.computeInvoiceFigures({ items: example.items, coupon: example.coupon });
    var checkout = pricing.computeTotals(example.items, example.coupon);
    ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (field) {
      assert.equal(figures[field], checkout[field], field);
    });
    assert.deepEqual(figures.rows.map(function (row) {
      return [row.gstPercent, row.lineTax];
    }), checkout.lines.map(function (line) {
      return [line.gstPercent, line.tax];
    }));
  });
});
