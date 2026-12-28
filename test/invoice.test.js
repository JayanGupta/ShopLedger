'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function characterize(order, expectedInvoice) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(checkout.subtotal, expectedInvoice.subtotal);
  assert.deepEqual(printed, expectedInvoice);
}

const mixedSlabs = [
  { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
  { name: 'Ghee', price: 400, qty: 1, hsn: '0405', gstRate: undefined }
];

test('order #1001 invoice resolves 5% and 12% HSN slabs from stored lines', function () {
  characterize({ id: 1001, items: mixedSlabs, coupon: '' }, {
    subtotal: 1040,
    discount: 0,
    tax: 80,
    cgst: 40,
    sgst: 40,
    total: 1120,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 400, gstPercent: 12, line: 400, lineTax: 48 }
    ]
  });
});

test('order #1002 SAVE10 invoice uses checkout discount before GST', function () {
  characterize({ id: 1002, items: mixedSlabs, coupon: 'SAVE10' }, {
    subtotal: 1040,
    discount: 104,
    tax: 72,
    cgst: 36,
    sgst: 36,
    total: 1008,
    rows: [
      { name: 'Rice', sku: '-', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
      { name: 'Ghee', sku: '-', hsn: '0405', qty: 1, price: 400, gstPercent: 12, line: 400, lineTax: 43.2 }
    ]
  });
});

test('order #1004 SAVE10 invoice respects the checkout ₹150 cap before GST', function () {
  const items = [
    { name: 'Tea Bulk Pack', price: 2240, qty: 1, hsn: '0902', gstRate: 18 }
  ];
  characterize({ id: 1004, items, coupon: 'SAVE10' }, {
    subtotal: 2240,
    discount: 150,
    tax: 376.2,
    cgst: 188.1,
    sgst: 188.1,
    total: 2466.2,
    rows: [
      { name: 'Tea Bulk Pack', sku: '-', hsn: '0902', qty: 1, price: 2240, gstPercent: 18, line: 2240, lineTax: 376.2 }
    ]
  });
});

test('order #1008 invoice calculates its 18% slab with no coupon', function () {
  const items = [
    { name: 'Coffee Blend', price: 1000, qty: 1, hsn: '0901', gstRate: 18 }
  ];
  characterize({ id: 1008, items, coupon: '' }, {
    subtotal: 1000,
    discount: 0,
    tax: 180,
    cgst: 90,
    sgst: 90,
    total: 1180,
    rows: [
      { name: 'Coffee Blend', sku: '-', hsn: '0901', qty: 1, price: 1000, gstPercent: 18, line: 1000, lineTax: 180 }
    ]
  });
});

test('invoice matches checkout totals and per-line GST for billed orders', function () {
  const cases = [
    { id: 1001, items: mixedSlabs, coupon: '' },
    { id: 1002, items: mixedSlabs, coupon: 'SAVE10' },
    { id: 1004, items: [{ name: 'Tea Bulk Pack', price: 2240, qty: 1, hsn: '0902', gstRate: 18 }], coupon: 'SAVE10' },
    { id: 1008, items: [{ name: 'Coffee Blend', price: 1000, qty: 1, hsn: '0901', gstRate: 18 }], coupon: '' }
  ];

  for (const order of cases) {
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const printed = invoice.computeInvoiceFigures(order);

    assert.deepEqual(
      { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
        cgst: printed.cgst, sgst: printed.sgst, total: printed.total },
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax,
        cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total },
      'order #' + order.id + ' invoice totals should match checkout'
    );
    assert.deepEqual(
      printed.rows.map(function (row) { return { gstPercent: row.gstPercent, lineTax: row.lineTax }; }),
      checkout.lines.map(function (line) { return { gstPercent: line.gstPercent, lineTax: line.tax }; }),
      'order #' + order.id + ' invoice line GST should match checkout'
    );
  }
});
