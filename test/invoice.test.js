var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('invoice matches checkout for mixed GST slabs and a capped pre-tax coupon', function () {
  var order = {
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 2 },
      { id: 6, name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 2 }
    ],
    coupon: 'SAVE10'
  };
  var checkout = pricing.computeTotals(order.items, order.coupon);
  var actual = invoice.computeInvoiceFigures(order);

  assert.deepStrictEqual([checkout.subtotal, checkout.discount, checkout.tax, checkout.total], [2180, 150, 160.17, 2190.17]);
  assert.deepStrictEqual([actual.subtotal, actual.discount, actual.tax, actual.cgst, actual.sgst, actual.total],
    [2180, 150, 160.17, 80.09, 80.08, 2190.17]);
  assert.deepStrictEqual(actual.rows.map(function (row) { return [row.gstPercent, row.lineTax]; }),
    [[5, 59.6], [12, 100.57]]);
  assert.deepStrictEqual([actual.subtotal, actual.discount, actual.tax, actual.total],
    [checkout.subtotal, checkout.discount, checkout.tax, checkout.total]);
});

// Checkout order lines contain HSN but no gstRate; keep that distinction here.
test('invoice uses 5% and 12% HSN slabs for mixed items', function () {
  var order = {
    items: [
      { id: 2, name: 'Dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2 },
      { id: 7, name: 'Butter', sku: 'DRY-002', hsn: '0405', price: 260, qty: 1 }
    ],
    coupon: ''
  };
  var actual = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(actual, {
    subtotal: 590, discount: 0, tax: 47.7, cgst: 23.85, sgst: 23.85, total: 637.7,
    rows: [
      { name: 'Dal', sku: 'GRN-002', hsn: '0713', qty: 2, price: 165, gstPercent: 5, line: 330, lineTax: 16.5 },
      { name: 'Butter', sku: 'DRY-002', hsn: '0405', qty: 1, price: 260, gstPercent: 12, line: 260, lineTax: 31.2 }
    ]
  });
  assert.deepStrictEqual([checkout.subtotal, checkout.discount, checkout.tax, checkout.total], [590, 0, 47.7, 637.7]);
});

test('invoice applies SAVE10 before tax on a 1020 subtotal', function () {
  var order = {
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { id: 4, name: 'Sunflower oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
    ],
    coupon: 'SAVE10'
  };
  var actual = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(actual, {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
    rows: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Sunflower oil', sku: 'OIL-001', hsn: '1512', qty: 2, price: 190, gstPercent: 5, line: 380, lineTax: 17.1 }
    ]
  });
  assert.deepStrictEqual([checkout.subtotal, checkout.discount, checkout.tax, checkout.total], [1020, 102, 45.9, 963.9]);
});

test('invoice applies the SAVE10 150 cap on a 2240 subtotal', function () {
  var order = {
    items: [
      { id: 5, name: 'Groundnut oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ],
    coupon: 'SAVE10'
  };
  var actual = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(actual, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    rows: [
      { name: 'Groundnut oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.deepStrictEqual([checkout.subtotal, checkout.discount, checkout.tax, checkout.total], [2240, 150, 104.5, 2194.5]);
});

test('CURRENT BEHAVIOUR: undiscounted 18% items match checkout', function () {
  var order = {
    items: [
      { id: 8, name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 },
      { id: 12, name: 'Concentrate', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2 }
    ],
    coupon: ''
  };
  var actual = invoice.computeInvoiceFigures(order);
  var checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(actual, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    rows: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 140, gstPercent: 18, line: 140, lineTax: 25.2 },
      { name: 'Concentrate', sku: 'BEV-003', hsn: '2106', qty: 2, price: 180, gstPercent: 18, line: 360, lineTax: 64.8 }
    ]
  });
  assert.deepStrictEqual([checkout.subtotal, checkout.discount, checkout.tax, checkout.total], [500, 0, 90, 590]);
});
