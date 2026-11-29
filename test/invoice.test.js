var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice matches checkout for mixed HSN slabs with a capped pre-tax coupon', function () {
  var order = {
    id: 2001,
    coupon: 'SAVE10',
    subtotal: 2240, discount: 150, tax: 120.17, total: 2210.17,
    items: [
      { id: 1, name: 'Rice', sku: 'RICE', price: 1000, qty: 2, hsn: '1006' },
      { id: 7, name: 'Butter', sku: 'BUTTER', price: 240, qty: 1, hsn: '0405' }
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);

  assert.deepStrictEqual(figures, {
    subtotal: 2240, discount: 150, tax: 120.17, cgst: 60.09, sgst: 60.08, total: 2210.17,
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 2, price: 1000, gstPercent: 5, line: 2000, lineTax: 93.3 },
      { name: 'Butter', sku: 'BUTTER', hsn: '0405', qty: 1, price: 240, gstPercent: 12, line: 240, lineTax: 26.87 }
    ]
  });
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (field) {
    assert.strictEqual(figures[field], billed[field], field + ' matches checkout');
  });
  figures.rows.forEach(function (row, index) {
    assert.strictEqual(row.lineTax, billed.lines[index].tax);
    assert.strictEqual(row.gstPercent, billed.lines[index].gstPercent);
  });
  var html = invoice.render(order);
  assert.match(html, /₹2210\.17/);
  assert.match(html, /₹120\.17/);
  assert.match(html, /-₹150\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

// Synthetic, in-memory orders only. HSN-only fixtures intentionally omit gstRate:
// both calculators resolve HSN slabs and apply checkout's discount rules.
// #1001 models the requested 5%/12% mix, rather than reproducing a database row.
var cases = [
  {
    name: '#1001 HSN-only 5%/12% items match checkout slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { id: 2, name: 'Dal', sku: 'DAL', price: 165, qty: 2, hsn: '0713' },
        { id: 7, name: 'Butter', sku: 'BUTTER', price: 260, qty: 1, hsn: '0405' }
      ]
    },
    expectedInvoice: {
      subtotal: 590, discount: 0, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7,
      rows: [
        { name: 'Dal', sku: 'DAL', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
        { name: 'Butter', sku: 'BUTTER', hsn: '0405', qty: 1, price: 260, gstPercent: 12, line: 260, lineTax: 31.2 }
      ]
    },
    expectedPricing: { subtotal: 590, discount: 0, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7 },
    matchesPricing: true
  },
  {
    name: '#1002 SAVE10 applies before HSN GST and matches checkout',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { id: 1, name: 'Rice', sku: 'RICE', price: 640, qty: 1, hsn: '1006' },
        { id: 4, name: 'Oil', sku: 'OIL', price: 190, qty: 2, hsn: '1512' }
      ]
    },
    expectedInvoice: {
      subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
      rows: [
        { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
        { name: 'Oil', sku: 'OIL', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
      ]
    },
    expectedPricing: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    matchesPricing: true
  },
  {
    name: '#1004 SAVE10 respects rupee 150 cap and matches checkout',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { id: 5, name: 'Groundnut oil', sku: 'OIL-5L', price: 1120, qty: 2, hsn: '1508' }
      ]
    },
    expectedInvoice: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [
        { name: 'Groundnut oil', sku: 'OIL-5L', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    },
    expectedPricing: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    matchesPricing: true
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all 18% without coupon matches pricing',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { id: 8, name: 'Tea', sku: 'TEA', price: 140, qty: 1, hsn: '0902' },
        { id: 12, name: 'Sherbet', sku: 'SHERBET', price: 180, qty: 2, hsn: '2106' }
      ]
    },
    expectedInvoice: {
      subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
      rows: [
        { name: 'Tea', sku: 'TEA', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
        { name: 'Sherbet', sku: 'SHERBET', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
      ]
    },
    expectedPricing: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    matchesPricing: true
  },
  {
    name: 'CURRENT BEHAVIOUR: explicit gstRate percentages override HSN in both calculators',
    order: {
      coupon: '',
      items: [
        { name: 'Explicit five', price: 100, qty: 2, hsn: '0902', gstRate: 5 },
        { name: 'Explicit twelve', price: 100, qty: 1, hsn: '0902', gstRate: 12 }
      ]
    },
    expectedInvoice: {
      subtotal: 300, discount: 0, tax: 22, cgst: 11, sgst: 11, total: 322,
      rows: [
        { name: 'Explicit five', sku: '-', hsn: '0902', qty: 2, price: 100, gstPercent: 5, line: 200, lineTax: 10 },
        { name: 'Explicit twelve', sku: '-', hsn: '0902', qty: 1, price: 100, gstPercent: 12, line: 100, lineTax: 12 }
      ]
    },
    expectedPricing: { subtotal: 300, discount: 0, tax: 22, cgst: 11, sgst: 11, total: 322 },
    matchesPricing: true
  }
];

cases.forEach(function (fixture) {
  test(fixture.name, function () {
    var actualInvoice = invoice.computeInvoiceFigures(fixture.order);
    var actualPricing = pricing.computeTotals(fixture.order.items, fixture.order.coupon);

    // Literal expectations characterize current outputs, including discrepancies.
    assert.deepStrictEqual(actualInvoice, fixture.expectedInvoice);
    Object.keys(fixture.expectedPricing).forEach(function (field) {
      assert.strictEqual(actualPricing[field], fixture.expectedPricing[field], 'pricing.' + field);
    });
    assert.strictEqual(actualInvoice.total === actualPricing.total, fixture.matchesPricing);
    assert.strictEqual(actualInvoice.tax === actualPricing.tax, fixture.matchesPricing);
  });
});
