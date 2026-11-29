var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function billedSummary(totals) {
  return {
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    cgst: totals.cgst,
    sgst: totals.sgst,
    total: totals.total
  };
}

test('CURRENT BEHAVIOUR: order #1001 uses supplied 5% and 12% GST rates with no coupon', function () {
  var items = [
    { id: 1, sku: 'GRN-001', name: '5% item', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
    { id: 7, sku: 'DRY-002', name: '12% item', hsn: '0405', price: 260, qty: 1, gstRate: 12 }
  ];
  var order = { id: 1001, coupon: '', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 900,
    discount: 0,
    tax: 63.2,
    cgst: 31.6,
    sgst: 31.6,
    total: 963.2,
    rows: [
      { name: '5% item', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: '12% item', sku: 'DRY-002', hsn: '0405', qty: 1, price: 260, gstPercent: 12, line: 260, lineTax: 31.2 }
    ]
  });
  assert.deepStrictEqual(billedSummary(billed), {
    subtotal: 900,
    discount: 0,
    tax: 63.2,
    cgst: 31.6,
    sgst: 31.6,
    total: 963.2
  });
});

test('CURRENT BEHAVIOUR: order #1002 SAVE10 applies the discount before GST', function () {
  var items = [
    { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
    { id: 4, sku: 'OIL-001', name: 'Sunflower oil', hsn: '1512', price: 190, qty: 2, gstRate: 5 }
  ];
  var order = { id: 1002, coupon: 'SAVE10', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    rows: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Sunflower oil', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.deepStrictEqual(billedSummary(billed), {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9
  });
});

test('CURRENT BEHAVIOUR: order #1004 SAVE10 applies the 150 rupee cap before GST', function () {
  var items = [
    { id: 5, sku: 'OIL-002', name: 'Groundnut oil', hsn: '1508', price: 1120, qty: 2, gstRate: 5 }
  ];
  var order = { id: 1004, coupon: 'SAVE10', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Groundnut oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.deepStrictEqual(billedSummary(billed), {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: order #1008 all-18% invoice matches billing with no coupon', function () {
  var items = [
    { id: 8, sku: 'BEV-001', name: 'Tea', hsn: '0902', price: 140, qty: 1, gstRate: 18 },
    { id: 12, sku: 'BEV-003', name: 'Kokum concentrate', hsn: '2106', price: 180, qty: 2, gstRate: 18 }
  ];
  var order = { id: 1008, coupon: '', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Kokum concentrate', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.deepStrictEqual(billedSummary(billed), {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590
  });
});

test('invoice matches checkout billing for HSN GST and a capped pre-tax coupon', function () {
  var items = [
    { id: 5, sku: 'OIL-002', name: 'Groundnut oil', hsn: '1508', price: 1120, qty: 2 }
  ];
  var order = { id: 1004, coupon: 'SAVE10', items: items };

  var invoiceFigures = invoice.computeInvoiceFigures(order);
  var billed = pricing.computeTotals(items, order.coupon);

  assert.deepStrictEqual(invoiceFigures, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Groundnut oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.deepStrictEqual(billedSummary(invoiceFigures), billedSummary(billed));
});
