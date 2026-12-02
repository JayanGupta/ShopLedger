var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Order lines produced by the order route carry HSN, but omit gstRate.
var mixedItems = [
  { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 640, qty: 1 },
  { id: 2, name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 450, qty: 1 }
];

function figures(items, coupon) {
  return {
    invoice: invoice.computeInvoiceFigures({ items: items, coupon: coupon }),
    checkout: pricing.computeTotals(items, coupon)
  };
}

test('CURRENT BEHAVIOUR: mixed 5% and 12% items use HSN slabs', function () {
  var result = figures(mixedItems, '');
  assert.deepEqual(result.invoice, {
    subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
    rows: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
    ]
  });
  assert.equal(result.checkout.tax, 86);
  assert.equal(result.checkout.total, 1176);
  assert.deepEqual(result.checkout.lines.map(function (line) { return line.gstPercent; }), [5, 12]);
});

test('CURRENT BEHAVIOUR: SAVE10 discount applies before tax', function () {
  var result = figures(mixedItems, 'SAVE10');
  assert.deepEqual(
    [result.invoice.subtotal, result.invoice.discount, result.invoice.tax, result.invoice.cgst, result.invoice.sgst, result.invoice.total],
    [1090, 109, 77.4, 38.7, 38.7, 1058.4]
  );
  assert.deepEqual(result.invoice.rows.map(function (row) { return [row.gstPercent, row.lineTax]; }), [[5, 28.8], [12, 48.6]]);
  assert.deepEqual([result.checkout.discount, result.checkout.tax, result.checkout.total], [109, 77.4, 1058.4]);
});

test('CURRENT BEHAVIOUR: SAVE10 invoice applies the discount cap', function () {
  var result = figures([{ id: 3, name: 'Oil', sku: 'OIL', hsn: '1508', price: 1120, qty: 2 }], 'SAVE10');
  assert.deepEqual(
    [result.invoice.subtotal, result.invoice.discount, result.invoice.tax, result.invoice.cgst, result.invoice.sgst, result.invoice.total],
    [2240, 150, 104.5, 52.25, 52.25, 2194.5]
  );
  assert.deepEqual(result.invoice.rows.map(function (row) { return [row.gstPercent, row.lineTax]; }), [[5, 104.5]]);
  assert.deepEqual([result.checkout.discount, result.checkout.tax, result.checkout.total], [150, 104.5, 2194.5]);
});

test('CURRENT BEHAVIOUR: 18% item without coupon matches checkout', function () {
  var result = figures([{ id: 4, name: 'Tea', sku: 'TEA', hsn: '0902', price: 500, qty: 1 }], '');
  assert.deepEqual(result.invoice, {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
    rows: [{ name: 'Tea', sku: 'TEA', hsn: '0902', qty: 1, price: 500, gstPercent: 18, line: 500, lineTax: 90 }]
  });
  assert.deepEqual([result.checkout.tax, result.checkout.cgst, result.checkout.sgst, result.checkout.total], [90, 45, 45, 590]);
});

test('invoice matches checkout for mixed slabs and capped coupon', function () {
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 1790, qty: 1 },
    { id: 2, name: 'Ghee', hsn: '0405', price: 450, qty: 1 }
  ];
  var result = figures(items, 'SAVE10');
  assert.deepEqual(
    [result.invoice.subtotal, result.invoice.discount, result.invoice.tax, result.invoice.cgst, result.invoice.sgst, result.invoice.total],
    [result.checkout.subtotal, result.checkout.discount, result.checkout.tax, result.checkout.cgst, result.checkout.sgst, result.checkout.total]
  );
  assert.deepEqual(result.invoice.rows.map(function (row) { return [row.gstPercent, row.lineTax]; }),
    result.checkout.lines.map(function (line) { return [line.gstPercent, line.tax]; }));
});
