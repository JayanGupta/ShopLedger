'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(id, name, hsn, price, qty) {
  return { id: id, name: name, hsn: hsn, price: price, qty: qty };
}

var cases = [
  {
    name: '#1001 mixed 18% and 5% HSN items without a coupon',
    items: [
      item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 2),
      item(2, 'Unpolished Toor Dal 1kg', '0713', 165, 2)
    ],
    coupon: '',
    invoice: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9, rates: [18, 5] },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    name: '#1002 SAVE10 on 5% HSN items',
    items: [
      item(1, 'Indrayani Basmati Rice 5kg', '1006', 640, 1),
      item(4, 'Cold-Pressed Sunflower Oil 1L', '1512', 190, 2)
    ],
    coupon: 'SAVE10',
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: '#1004 SAVE10 with the ₹150 maximum discount',
    items: [item(5, 'Cold-Pressed Groundnut Oil 5L', '1508', 1120, 2)],
    coupon: 'SAVE10',
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: '#1008 all 18% HSN items without a coupon',
    items: [
      item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 1),
      item(12, 'Kokum Sherbet Concentrate 750ml', '2106', 180, 2)
    ],
    coupon: '',
    invoice: { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18, 18] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

cases.forEach(function (entry) {
  test('invoice figures match checkout for ' + entry.name, function () {
    var invoiceFigures = invoice.computeInvoiceFigures({ items: entry.items, coupon: entry.coupon });
    var checkoutFigures = pricing.computeTotals(entry.items, entry.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      total: invoiceFigures.total,
      rates: invoiceFigures.rows.map(function (row) { return row.gstPercent; })
    }, entry.invoice);
    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total
    }, entry.checkout);
  });
});

test('invoice.computeInvoiceFigures matches checkout pricing totals and HSN GST slabs', function () {
  cases.forEach(function (entry) {
    var invoiceFigures = invoice.computeInvoiceFigures({ items: entry.items, coupon: entry.coupon });
    var checkoutFigures = pricing.computeTotals(entry.items, entry.coupon);

    assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal, entry.name + ' subtotal');
    assert.equal(invoiceFigures.discount, checkoutFigures.discount, entry.name + ' discount');
    assert.equal(invoiceFigures.tax, checkoutFigures.tax, entry.name + ' tax');
    assert.equal(invoiceFigures.cgst, checkoutFigures.cgst, entry.name + ' cgst');
    assert.equal(invoiceFigures.sgst, checkoutFigures.sgst, entry.name + ' sgst');
    assert.equal(invoiceFigures.total, checkoutFigures.total, entry.name + ' total');
    assert.deepEqual(
      invoiceFigures.rows.map(function (row) { return row.gstPercent; }),
      checkoutFigures.lines.map(function (line) { return line.gstPercent; }),
      entry.name + ' gstPercent'
    );
    assert.deepEqual(
      invoiceFigures.rows.map(function (row) { return row.lineTax; }),
      checkoutFigures.lines.map(function (line) { return line.tax; }),
      entry.name + ' lineTax'
    );
  });
});
