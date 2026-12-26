var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// Checkout snapshots carry HSN; the explicit 18% rate also covers a pre-rated line.
var cases = [
  {
    id: 1001,
    name: 'uses the 5% and 12% HSN slabs',
    items: [
      { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 125, qty: 2 },
      { id: 2, name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 360, qty: 1 }
    ],
    coupon: '',
    checkout: { subtotal: 610, discount: 0, tax: 55.70, total: 665.70 },
    printed: { subtotal: 610, discount: 0, tax: 55.70, cgst: 27.85, sgst: 27.85, total: 665.70 },
    rows: [
      { gstPercent: 5, line: 250, lineTax: 12.50 },
      { gstPercent: 12, line: 360, lineTax: 43.20 }
    ]
  },
  {
    id: 1002,
    name: 'applies SAVE10 before GST',
    items: [
      { id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 300, qty: 2 },
      { id: 3, name: 'Sunflower oil', sku: 'OIL', hsn: '1512', price: 420, qty: 1 }
    ],
    coupon: 'SAVE10',
    checkout: { subtotal: 1020, discount: 102, tax: 45.90, total: 963.90 },
    printed: { subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90 },
    rows: [
      { gstPercent: 5, line: 600, lineTax: 27 },
      { gstPercent: 5, line: 420, lineTax: 18.90 }
    ]
  },
  {
    id: 1004,
    name: 'honors the SAVE10 cap on a subtotal of 2240',
    items: [
      { id: 4, name: 'Groundnut oil', sku: 'GROUNDNUT', hsn: '1508', price: 1120, qty: 2 }
    ],
    coupon: 'SAVE10',
    checkout: { subtotal: 2240, discount: 150, tax: 104.50, total: 2194.50 },
    printed: { subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50 },
    rows: [
      { gstPercent: 5, line: 2240, lineTax: 104.50 }
    ]
  },
  {
    id: 1008,
    name: 'matches checkout on an all-18% order without a coupon',
    items: [
      { id: 5, name: 'Tea', sku: 'TEA', hsn: '0902', gstRate: 18, price: 150, qty: 2 },
      { id: 6, name: 'Syrup', sku: 'SYRUP', hsn: '2106', price: 200, qty: 1 }
    ],
    coupon: '',
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    printed: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    rows: [
      { gstPercent: 18, line: 300, lineTax: 54 },
      { gstPercent: 18, line: 200, lineTax: 36 }
    ]
  }
];

cases.forEach(function (example) {
  test('CURRENT BEHAVIOUR: #' + example.id + ' ' + example.name, function () {
    var checkout = pricing.computeTotals(example.items, example.coupon);
    Object.keys(example.checkout).forEach(function (key) {
      assert.equal(checkout[key], example.checkout[key], 'checkout ' + key);
    });

    var order = { id: example.id, items: example.items, coupon: example.coupon, total: checkout.total };
    var printed = invoice.computeInvoiceFigures(order);
    Object.keys(example.printed).forEach(function (key) {
      assert.equal(printed[key], example.printed[key], 'invoice ' + key);
    });
    assert.deepEqual(printed.rows.map(function (row) {
      return { gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax };
    }), example.rows);
  });
});

test('invoice matches checkout for mixed HSN slabs and a capped pre-tax coupon', function () {
  var items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 560, qty: 2 },
    { id: 2, name: 'Ghee', hsn: '0405', price: 1120, qty: 1 }
  ];
  var coupon = 'SAVE10';
  var checkout = pricing.computeTotals(items, coupon);
  assert.deepEqual(
    [checkout.subtotal, checkout.discount, checkout.tax, checkout.cgst, checkout.sgst, checkout.total],
    [2240, 150, 177.65, 88.83, 88.82, 2267.65]
  );

  var order = { id: 1, items: items, coupon: coupon, total: checkout.total };
  var printed = invoice.computeInvoiceFigures(order);
  ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].forEach(function (key) {
    assert.equal(printed[key], checkout[key], 'invoice ' + key);
  });
  assert.deepEqual(printed.rows.map(function (row) {
    return [row.hsn, row.gstPercent, row.lineTax];
  }), [['1006', 5, 52.25], ['0405', 12, 125.40]]);

  var html = invoice.render(order);
  assert.match(html, />5%<\/td><td class="r">.52\.25<\/td>/);
  assert.match(html, />12%<\/td><td class="r">.125\.40<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">.2267\.65<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
