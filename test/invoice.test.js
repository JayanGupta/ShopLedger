var test = require('node:test');
var assert = require('node:assert');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function order(id, items, coupon) {
  return { id: id, items: items, coupon: coupon };
}

test('invoice figures match checkout billing for mixed HSN GST slabs', function () {
  var items = [
    { name: 'Rice', price: 400, qty: 1, hsn: '1006', gstRate: undefined },
    { name: 'Ghee', price: 600, qty: 1, hsn: '0405', gstRate: undefined }
  ];
  var figures = invoice.computeInvoiceFigures(order(1001, items, ''));
  var checkout = pricing.computeTotals(items, '');

  assert.deepStrictEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    gstPercent: figures.rows.map(function (row) { return row.gstPercent; }),
    lineTax: figures.rows.map(function (row) { return row.lineTax; })
  }, {
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total,
    gstPercent: [5, 12],
    lineTax: [20, 72]
  });
});

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% HSN items match checkout slabs', function () {
  var items = [
    { name: 'Rice', price: 400, qty: 1, hsn: '1006', gstRate: undefined },
    { name: 'Ghee', price: 600, qty: 1, hsn: '0405', gstRate: undefined }
  ];
  var figures = invoice.computeInvoiceFigures(order(1001, items, ''));
  var checkout = pricing.computeTotals(items, '');

  assert.deepStrictEqual(figures, {
    subtotal: 1000,
    discount: 0,
    tax: 92,
    cgst: 46,
    sgst: 46,
    total: 1092,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 400, gstPercent: 5, line: 400, lineTax: 20 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 600, gstPercent: 12, line: 600, lineTax: 72 }
    ]
  });
  assert.strictEqual(checkout.total, 1092);
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 invoice matches checkout discount before tax', function () {
  var items = [
    { name: 'Tea', price: 1000, qty: 1, hsn: '0902', gstRate: undefined }
  ];
  var figures = invoice.computeInvoiceFigures(order(1002, items, 'SAVE10'));
  var checkout = pricing.computeTotals(items, 'SAVE10');

  assert.deepStrictEqual(figures, {
    subtotal: 1000,
    discount: 100,
    tax: 162,
    cgst: 81,
    sgst: 81,
    total: 1062,
    rows: [
      { name: 'Tea', sku: '-', hsn: '0902', qty: 1, price: 1000, gstPercent: 18, line: 1000, lineTax: 162 }
    ]
  });
  assert.deepStrictEqual(checkout, {
    subtotal: 1000,
    discount: 100,
    taxable: 900,
    tax: 162,
    cgst: 81,
    sgst: 81,
    total: 1062,
    lines: [
      { id: undefined, name: 'Tea', hsn: '0902', gstPercent: 18, gross: 1000, discount: 100, taxable: 900, tax: 162, net: 1062 }
    ]
  });
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 on ₹2,240 applies the ₹150 cap before tax', function () {
  var items = [
    { name: 'Rice bulk', price: 2240, qty: 1, hsn: '1006', gstRate: undefined }
  ];
  var figures = invoice.computeInvoiceFigures(order(1004, items, 'SAVE10'));
  var checkout = pricing.computeTotals(items, 'SAVE10');

  assert.deepStrictEqual(figures, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    rows: [
      { name: 'Rice bulk', sku: '-', hsn: '1006', qty: 1, price: 2240, gstPercent: 5, line: 2240, lineTax: 104.5 }
    ]
  });
  assert.deepStrictEqual({ discount: checkout.discount, tax: checkout.tax, total: checkout.total }, {
    discount: 150,
    tax: 104.5,
    total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: #1008 all-18% order without coupon matches checkout totals', function () {
  var items = [
    { name: 'Tea', price: 500, qty: 1, hsn: '0902', gstRate: undefined }
  ];
  var figures = invoice.computeInvoiceFigures(order(1008, items, ''));
  var checkout = pricing.computeTotals(items, '');

  assert.deepStrictEqual(figures, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    rows: [
      { name: 'Tea', sku: '-', hsn: '0902', qty: 1, price: 500, gstPercent: 18, line: 500, lineTax: 90 }
    ]
  });
  assert.strictEqual(checkout.total, figures.total);
});
