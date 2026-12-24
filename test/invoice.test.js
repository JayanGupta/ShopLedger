'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(id, name, hsn, price, qty, gstRate) {
  return { id, name, sku: 'SKU-' + id, hsn, price, qty, gstRate };
}

const mixedItems = [
  line(1, 'Rice', '1006', 100, 4, 5),
  line(2, 'Ghee', '0405', 100, 2, 12)
];

const cases = [
  {
    name: 'Invoice matches checkout for order #1001: mixed HSN slabs, no coupon',
    order: { id: 1001, items: mixedItems, coupon: '' },
    expected: { subtotal: 600, discount: 0, tax: 44, cgst: 22, sgst: 22, total: 644, rates: [5, 12] }
  },
  {
    name: 'Invoice matches checkout for order #1002: mixed HSN slabs with SAVE10',
    order: { id: 1002, items: mixedItems, coupon: 'SAVE10' },
    expected: { subtotal: 600, discount: 60, tax: 39.6, cgst: 19.8, sgst: 19.8, total: 579.6, rates: [5, 12] }
  },
  {
    name: 'Invoice matches checkout for order #1004: SAVE10 cap on ₹2,240',
    order: {
      id: 1004,
      items: [
        line(1, 'Rice', '1006', 100, 14, 5),
        line(2, 'Ghee', '0405', 140, 6, 12)
      ],
      coupon: 'SAVE10'
    },
    expected: { subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36, rates: [5, 12] }
  },
  {
    name: 'Invoice matches checkout for order #1008: all 18% items, no coupon',
    order: { id: 1008, items: [line(3, 'Tea', '0902', 180, 2, 18)], coupon: '' },
    expected: { subtotal: 360, discount: 0, tax: 64.8, cgst: 32.4, sgst: 32.4, total: 424.8, rates: [18] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total,
        rates: invoiceFigures.rows.map((row) => row.gstPercent)
      },
      scenario.expected
    );
    assert.equal(checkoutFigures.subtotal, scenario.order.id === 1004 ? 2240 : scenario.order.id === 1008 ? 360 : 600);
    assert.equal(checkoutFigures.discount, scenario.order.id === 1004 ? 150 : scenario.order.id === 1002 ? 60 : 0);

    assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal);
    assert.equal(invoiceFigures.discount, checkoutFigures.discount);
    assert.equal(invoiceFigures.tax, checkoutFigures.tax);
    assert.equal(invoiceFigures.cgst, checkoutFigures.cgst);
    assert.equal(invoiceFigures.sgst, checkoutFigures.sgst);
    assert.equal(invoiceFigures.total, checkoutFigures.total);
  });
}

test('Invoice matches checkout for capped SAVE10 discount and post-discount HSN GST', () => {
  const items = [
    line(1, 'Rice', '1006', 100, 14, 5),
    line(2, 'Ghee', '0405', 140, 6, 12)
  ];
  const order = { id: 1004, items, coupon: 'SAVE10' };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(items, order.coupon);

  assert.deepEqual(
    {
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax }))
    },
    {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      rows: checkoutFigures.lines.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.tax }))
    }
  );
});
