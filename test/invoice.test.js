'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function item(name, sku, hsn, price, qty, gstRate) {
  return {
    name: name,
    sku: sku,
    hsn: hsn,
    price: price,
    qty: qty,
    gstRate: gstRate
  };
}

var cases = [
  {
    name: 'Invoice matches checkout: order #1001 style, 5% and 12% items, no coupon',
    coupon: '',
    items: [
      item('Toor Dal', 'GRN-002', '0713', 165, 2, 5),
      item('Ghee', 'DRY-001', '0405', 450, 1, 12)
    ],
    expected: {
      subtotal: 780,
      discount: 0,
      tax: 70.5,
      cgst: 35.25,
      sgst: 35.25,
      total: 850.5,
      rows: [
        { name: 'Toor Dal', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
        { name: 'Ghee', sku: 'DRY-001', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
      ]
    }
  },
  {
    name: 'Invoice matches checkout: order #1002 style, SAVE10 on mixed 5% items',
    coupon: 'SAVE10',
    items: [
      item('Rice', 'GRN-001', '1006', 640, 1, 5),
      item('Sunflower Oil', 'OIL-001', '1512', 190, 2, 5)
    ],
    expected: {
      subtotal: 1020,
      discount: 102,
      tax: 45.9,
      cgst: 22.95,
      sgst: 22.95,
      total: 963.9,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
        { name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
      ]
    }
  },
  {
    name: 'Invoice matches checkout: order #1004 style, SAVE10 cap applies on ₹2,240',
    coupon: 'SAVE10',
    items: [item('Groundnut Oil', 'OIL-002', '1508', 1120, 2, 5)],
    expected: {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      rows: [
        { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    }
  },
  {
    name: 'Invoice matches checkout: order #1008 style, all 18% items and no coupon',
    coupon: '',
    items: [
      item('Packaged Tea', 'BEV-001', '0902', 140, 1, 18),
      item('Kokum Sherbet', 'BEV-003', '2106', 180, 2, 18)
    ],
    expected: {
      subtotal: 500,
      discount: 0,
      tax: 90,
      cgst: 45,
      sgst: 45,
      total: 590,
      rows: [
        { name: 'Packaged Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
        { name: 'Kokum Sherbet', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
      ]
    }
  }
];

cases.forEach(function (example) {
  test(example.name, function () {
    var order = { items: example.items, coupon: example.coupon };
    var invoiceFigures = invoice.computeInvoiceFigures(order);
    var checkoutFigures = pricing.computeTotals(example.items, example.coupon);

    assert.ok(checkoutFigures, 'checkout calculation ran for comparison');
    assert.deepStrictEqual(invoiceFigures, example.expected);
  });
});

test('Invoice figures match checkout totals, coupon and per-line GST', function () {
  cases.forEach(function (example) {
    var itemsWithoutStoredRate = example.items.map(function (it) {
      return {
        name: it.name,
        sku: it.sku,
        hsn: it.hsn,
        price: it.price,
        qty: it.qty
      };
    });
    var checkout = pricing.computeTotals(itemsWithoutStoredRate, example.coupon);
    var invoiceFigures = invoice.computeInvoiceFigures({
      items: itemsWithoutStoredRate,
      coupon: example.coupon
    });

    assert.equal(invoiceFigures.subtotal, checkout.subtotal, example.name + ' subtotal');
    assert.equal(invoiceFigures.discount, checkout.discount, example.name + ' discount');
    assert.equal(invoiceFigures.tax, checkout.tax, example.name + ' GST');
    assert.equal(invoiceFigures.cgst, checkout.cgst, example.name + ' CGST');
    assert.equal(invoiceFigures.sgst, checkout.sgst, example.name + ' SGST');
    assert.equal(invoiceFigures.total, checkout.total, example.name + ' total');
    assert.deepStrictEqual(
      invoiceFigures.rows.map(function (row) {
        return { gstPercent: row.gstPercent, lineTax: row.lineTax };
      }),
      checkout.lines.map(function (line) {
        return { gstPercent: line.gstPercent, lineTax: line.tax };
      }),
      example.name + ' per-line GST'
    );
  });
});
