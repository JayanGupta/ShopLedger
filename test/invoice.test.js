var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

// The checkout route stores HSN on each order line and leaves gstRate unset.
var mixedItems = [
  { id: 1, name: 'Rice', hsn: '1006', price: 300, qty: 2 },
  { id: 2, name: 'Ghee', hsn: '0405', price: 400, qty: 1 }
];
var cappedItems = [
  { id: 1, name: 'Rice', hsn: '1006', price: 350, qty: 4 },
  { id: 2, name: 'Ghee', hsn: '0405', price: 420, qty: 2 }
];

function totals(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total
  };
}

function lineGst(figures) {
  return figures.rows.map(function (row) {
    return { hsn: row.hsn, rate: row.gstPercent, tax: row.lineTax };
  });
}

test('CURRENT BEHAVIOUR: #1001-style invoice honours the 5% and 12% HSN slabs', function () {
  var order = { id: 1001, items: mixedItems, coupon: '' };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(totals(billed), {
    subtotal: 1000, discount: 0, tax: 78, cgst: 39, sgst: 39, total: 1078
  });
  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(lineGst(printed), [
    { hsn: '1006', rate: 5, tax: 30 },
    { hsn: '0405', rate: 12, tax: 48 }
  ]);
});

test('CURRENT BEHAVIOUR: #1002-style invoice applies SAVE10 before GST', function () {
  var order = {
    id: 1002,
    items: [{ id: 3, name: 'Tea', hsn: '0902', price: 500, qty: 2 }],
    coupon: 'SAVE10'
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(totals(billed), {
    subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062
  });
  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(lineGst(printed), [{ hsn: '0902', rate: 18, tax: 162 }]);
});

test('CURRENT BEHAVIOUR: #1004-style invoice caps SAVE10 at ₹150 on ₹2,240', function () {
  var order = { id: 1004, items: cappedItems, coupon: 'SAVE10' };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(totals(billed), {
    subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36
  });
  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(lineGst(printed), [
    { hsn: '1006', rate: 5, tax: 65.31 },
    { hsn: '0405', rate: 12, tax: 94.05 }
  ]);
});

test('CURRENT BEHAVIOUR: #1008-style invoice matches an all-18% order without a coupon', function () {
  var order = {
    id: 1008,
    items: [
      { id: 3, name: 'Tea', hsn: '0902', price: 225, qty: 2 },
      { id: 4, name: 'Coffee', hsn: '0901', price: 350, qty: 1 }
    ],
    coupon: ''
  };
  var billed = pricing.computeTotals(order.items, order.coupon);
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(totals(printed), {
    subtotal: 800, discount: 0, tax: 144, cgst: 72, sgst: 72, total: 944
  });
  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(lineGst(printed), [
    { hsn: '0902', rate: 18, tax: 81 },
    { hsn: '0901', rate: 18, tax: 63 }
  ]);
});

test('Invoice matches the billed mixed-slab order with a capped coupon', function () {
  var billed = pricing.computeTotals(cappedItems, 'SAVE10');
  var order = {
    id: 1004,
    items: cappedItems,
    coupon: 'SAVE10',
    subtotal: billed.subtotal,
    discount: billed.discount,
    tax: billed.tax,
    total: billed.total
  };
  var printed = invoice.computeInvoiceFigures(order);

  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(lineGst(printed), [
    { hsn: '1006', rate: 5, tax: 65.31 },
    { hsn: '0405', rate: 12, tax: 94.05 }
  ]);

  var html = invoice.render(order);
  assert.match(html, /Gross Subtotal<\/td><td class="r">₹2240\.00/);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">₹159\.36/);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td class="r"[^>]+>-₹150\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2249\.36/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
