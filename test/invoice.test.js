var test = require('node:test');
var assert = require('node:assert').strict;
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Synthetic fixtures only: never load the database or persistence modules.
// Saved order lines have HSN but no gstRate. Explicit undefined preserves that
// shape: invoice and pricing now both resolve the HSN slab.
// #1001 models the requested 5% / 12% mix, not an exact historical record.
var cases = [
  {
    name: '#1001 invoice uses HSN 5% and 12% slabs',
    id: 1001,
    coupon: '',
    items: [
      { id: 2, name: 'Dal', sku: 'GRN-002', price: 165, qty: 2, hsn: '0713', gstRate: undefined },
      { id: 6, name: 'Ghee', sku: 'DRY-001', price: 450, qty: 1, hsn: '0405', gstRate: undefined }
    ],
    invoice: { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5 },
    rows: [
      { name: 'Dal', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
    ],
    pricing: { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5 },
    pricingRates: [5, 12],
    matches: true
  },
  {
    name: '#1002 SAVE10 invoice applies discount before tax',
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
      { id: 4, name: 'Oil', sku: 'OIL-001', price: 190, qty: 2, hsn: '1512', gstRate: undefined }
    ],
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    rows: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Oil', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ],
    pricing: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    pricingRates: [5, 5],
    matches: true
  },
  {
    name: '#1004 SAVE10 invoice respects the 150 rupee cap',
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Groundnut oil', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508', gstRate: undefined }
    ],
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    rows: [
      { name: 'Groundnut oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ],
    pricing: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    pricingRates: [5],
    matches: true
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all 18% without coupon matches pricing',
    id: 1008,
    coupon: '',
    items: [
      { id: 8, name: 'Tea', sku: 'BEV-001', price: 140, qty: 1, hsn: '0902', gstRate: undefined },
      { id: 12, name: 'Sherbet', sku: 'BEV-003', price: 180, qty: 2, hsn: '2106', gstRate: undefined }
    ],
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    rows: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Sherbet', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ],
    pricing: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    pricingRates: [18, 18],
    matches: true
  }
];

cases.forEach(function (fixture) {
  test(fixture.name, function () {
    var order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
    var actualInvoice = invoice.computeInvoiceFigures(order);
    var actualPricing = pricing.computeTotals(order.items, order.coupon);

    // Pin the complete current invoice, including row GST and CGST/SGST.
    assert.deepStrictEqual(actualInvoice, Object.assign({}, fixture.invoice, {
      rows: fixture.rows
    }));

    var billed = {
      subtotal: actualPricing.subtotal,
      discount: actualPricing.discount,
      tax: actualPricing.tax,
      cgst: actualPricing.cgst,
      sgst: actualPricing.sgst,
      total: actualPricing.total
    };
    assert.deepStrictEqual(billed, fixture.pricing);
    assert.deepStrictEqual(actualPricing.lines.map(function (line) {
      return line.gstPercent;
    }), fixture.pricingRates);
    assert.strictEqual(actualInvoice.total === actualPricing.total, fixture.matches);
  });
});

test('invoice matches checkout totals and per-line GST after capped pre-tax discounts', function () {
  cases.forEach(function (fixture) {
    var order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
    var billed = pricing.computeTotals(order.items, order.coupon);
    var printed = invoice.computeInvoiceFigures(order);

    ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (field) {
      assert.strictEqual(printed[field], billed[field], '#' + order.id + ' ' + field);
    });
    assert.deepStrictEqual(printed.rows.map(function (row) {
      return { gstPercent: row.gstPercent, lineTax: row.lineTax };
    }), billed.lines.map(function (line) {
      return { gstPercent: line.gstPercent, lineTax: line.tax };
    }), '#' + order.id + ' line GST');
  });
});
