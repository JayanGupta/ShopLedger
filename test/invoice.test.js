var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// All fixtures are in memory. No store, server, or database imports.
// gstRate is deliberately undefined: HSN-only order snapshots exercise the
// shared HSN slab lookup, rather than supplying a resolved rate.
// #1001 is modelled with the requested 5%/12% mix, not historical DB data.
var cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 uses 5% and 12% HSN slabs',
    id: 1001,
    coupon: '',
    items: [
      { id: 2, name: 'Dal', sku: 'GRN-002', price: 165, qty: 2, hsn: '0713', gstRate: undefined },
      { id: 7, name: 'Butter', sku: 'DRY-002', price: 260, qty: 1, hsn: '0405', gstRate: undefined }
    ],
    checkout: { subtotal: 590, discount: 0, taxable: 590, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7 },
    checkoutSlabs: [5, 12],
    checkoutLineTaxes: [16.5, 31.2],
    expectedInvoice: {
      subtotal: 590, discount: 0, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7,
      rows: [
        { name: 'Dal', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
        { name: 'Butter', sku: 'DRY-002', hsn: '0405', qty: 1, price: 260, gstPercent: 12, line: 260, lineTax: 31.2 }
      ]
    },
    matchesCheckout: true
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 applies SAVE10 before HSN GST',
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
      { id: 4, name: 'Sunflower oil', sku: 'OIL-001', price: 190, qty: 2, hsn: '1512', gstRate: undefined }
    ],
    checkout: { subtotal: 1020, discount: 102, taxable: 918, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    checkoutSlabs: [5, 5],
    checkoutLineTaxes: [28.8, 17.1],
    expectedInvoice: {
      subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
        { name: 'Sunflower oil', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
      ]
    },
    matchesCheckout: true
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 enforces the SAVE10 cap before GST',
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Groundnut oil', sku: 'OIL-002', price: 1120, qty: 2, hsn: '1508', gstRate: undefined }
    ],
    checkout: { subtotal: 2240, discount: 150, taxable: 2090, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    checkoutSlabs: [5],
    checkoutLineTaxes: [104.5],
    expectedInvoice: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [
        { name: 'Groundnut oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    },
    matchesCheckout: true
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon',
    id: 1008,
    coupon: '',
    items: [
      { id: 8, name: 'Tea', sku: 'BEV-001', price: 140, qty: 1, hsn: '0902', gstRate: undefined },
      { id: 12, name: 'Sherbet', sku: 'BEV-003', price: 180, qty: 2, hsn: '2106', gstRate: undefined }
    ],
    checkout: { subtotal: 500, discount: 0, taxable: 500, tax: 90, cgst: 45, sgst: 45, total: 590 },
    checkoutSlabs: [18, 18],
    checkoutLineTaxes: [25.2, 64.8],
    expectedInvoice: {
      subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
      rows: [
        { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
        { name: 'Sherbet', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
      ]
    },
    matchesCheckout: true
  }
];

cases.forEach(function (fixture) {
  test(fixture.name, function () {
    var order = { id: fixture.id, items: fixture.items, coupon: fixture.coupon };
    var actualInvoice = invoice.computeInvoiceFigures(order);
    var checkout = pricing.computeTotals(order.items, order.coupon);

    // Literal expectations pin the invoice and checkout figures independently.
    // Checkout is a separately asserted comparison, not the invoice oracle.
    assert.deepStrictEqual(actualInvoice, fixture.expectedInvoice);
    Object.keys(fixture.checkout).forEach(function (key) {
      assert.strictEqual(checkout[key], fixture.checkout[key], 'checkout ' + key);
    });
    assert.deepStrictEqual(checkout.lines.map(function (line) {
      return line.gstPercent;
    }), fixture.checkoutSlabs);
    assert.deepStrictEqual(checkout.lines.map(function (line) {
      return line.tax;
    }), fixture.checkoutLineTaxes);
    assert.strictEqual(actualInvoice.total === checkout.total, fixture.matchesCheckout, 'total agreement');
    assert.strictEqual(actualInvoice.tax === checkout.tax, fixture.matchesCheckout, 'GST agreement');
  });
});

test('invoice matches checkout for mixed HSN slabs with a capped pre-tax coupon', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', price: 640, qty: 2, hsn: '1006' },
      { id: 7, name: 'Butter', price: 260, qty: 2, hsn: '0405' },
      { id: 8, name: 'Tea', price: 140, qty: 2, hsn: '0902' }
    ]
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var actualInvoice = invoice.computeInvoiceFigures(order);
  var expected = {
    subtotal: 2080, discount: 150, tax: 164.05,
    cgst: 82.03, sgst: 82.02, total: 2094.05
  };

  Object.keys(expected).forEach(function (key) {
    assert.strictEqual(checkout[key], expected[key], 'checkout ' + key);
    assert.strictEqual(actualInvoice[key], expected[key], 'invoice ' + key);
  });
  assert.deepStrictEqual(actualInvoice.rows.map(function (row) {
    return { gstPercent: row.gstPercent, tax: row.lineTax, gross: row.line };
  }), [
    { gstPercent: 5, tax: 59.38, gross: 1280 },
    { gstPercent: 12, tax: 57.9, gross: 520 },
    { gstPercent: 18, tax: 46.77, gross: 280 }
  ]);
});
