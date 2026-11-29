var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice matches checkout for mixed HSN slabs and a capped pre-tax coupon', function () {
  var order = {
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 480, qty: 2, hsn: '0405' }
    ]
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var figures = invoice.computeInvoiceFigures(order);

  assert.strictEqual(billed.subtotal, 2240);
  assert.strictEqual(billed.discount, 150);
  assert.strictEqual(billed.tax, 167.2);
  assert.strictEqual(billed.total, 2257.2);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (field) {
    assert.strictEqual(figures[field], billed[field], field);
  });
  assert.deepStrictEqual(figures.rows.map(function (row) {
    return { gstPercent: row.gstPercent, lineTax: row.lineTax };
  }), [
    { gstPercent: 5, lineTax: 59.71 },
    { gstPercent: 12, lineTax: 107.49 }
  ]);
  assert.ok(invoice.render(order).includes('2257.20'));
});

// Synthetic fixtures model the supplied order scenarios, without loading db.json.
// Saved order lines have hsn but omit gstRate. Explicit undefined reproduces
// that input and exercises HSN-based tax calculation.
var scenarios = [
  {
    name: '#1001 invoice uses mixed HSN rates without a coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { id: 1, name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
        { id: 2, name: 'Ghee', price: 500, qty: 1, hsn: '0405', gstRate: undefined }
      ]
    },
    expectedInvoice: {
      subtotal: 1140, discount: 0, tax: 92,
      cgst: 46, sgst: 46, total: 1232,
      rows: [
        { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
        { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 500, gstPercent: 12, line: 500, lineTax: 60 }
      ]
    },
    expectedPricing: { subtotal: 1140, discount: 0, tax: 92, cgst: 46, sgst: 46, total: 1232 }
  },
  {
    name: '#1002 invoice applies SAVE10 before tax',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { id: 1, name: 'Rice', price: 500, qty: 2, hsn: '1006', gstRate: undefined }
      ]
    },
    expectedInvoice: {
      subtotal: 1000, discount: 100, tax: 45,
      cgst: 22.5, sgst: 22.5, total: 945,
      rows: [
        { name: 'Rice', sku: '-', hsn: '1006', qty: 2, price: 500, gstPercent: 5, line: 1000, lineTax: 45 }
      ]
    },
    expectedPricing: { subtotal: 1000, discount: 100, tax: 45, cgst: 22.5, sgst: 22.5, total: 945 }
  },
  {
    name: '#1004 invoice caps SAVE10 at 150 on 2240 before tax',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { id: 1, name: 'Rice', price: 1120, qty: 2, hsn: '1006', gstRate: undefined }
      ]
    },
    expectedInvoice: {
      subtotal: 2240, discount: 150, tax: 104.5,
      cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [
        { name: 'Rice', sku: '-', hsn: '1006', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    },
    expectedPricing: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all 18% without coupon matches billing',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { id: 1, name: 'Tea', price: 200, qty: 2, hsn: '0902', gstRate: undefined },
        { id: 2, name: 'Coffee', price: 100, qty: 1, hsn: '0901', gstRate: undefined }
      ]
    },
    expectedInvoice: {
      subtotal: 500, discount: 0, tax: 90,
      cgst: 45, sgst: 45, total: 590,
      rows: [
        { name: 'Tea', sku: '-', hsn: '0902', qty: 2, price: 200, gstPercent: 18, line: 400, lineTax: 72 },
        { name: 'Coffee', sku: '-', hsn: '0901', qty: 1, price: 100, gstPercent: 18, line: 100, lineTax: 18 }
      ]
    },
    expectedPricing: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
  }
];

scenarios.forEach(function (scenario) {
  test(scenario.name, function () {
    var order = scenario.order;
    var invoiceFigures = invoice.computeInvoiceFigures(order);
    var billingFigures = pricing.computeTotals(order.items, order.coupon);

    // Literal expectations pin the invoice and checkout calculations.
    assert.deepStrictEqual(invoiceFigures, scenario.expectedInvoice);
    assert.deepStrictEqual({
      subtotal: billingFigures.subtotal,
      discount: billingFigures.discount,
      tax: billingFigures.tax,
      cgst: billingFigures.cgst,
      sgst: billingFigures.sgst,
      total: billingFigures.total
    }, scenario.expectedPricing);
  });
});
