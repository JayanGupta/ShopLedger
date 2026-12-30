'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const orders = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Dal', sku: 'DAL-1', hsn: '0713', price: 165, qty: 2, gstRate: 5 },
      { name: 'Ghee', sku: 'GHEE-1', hsn: '0405', price: 450, qty: 1, gstRate: 12 }
    ],
    expected: {
      invoice: { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5,
        rows: [{ gstPercent: 5, line: 330, lineTax: 16.5 }, { gstPercent: 12, line: 450, lineTax: 54 }] },
      checkout: { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5 }
    }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'RICE-1', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { name: 'Sunflower Oil', sku: 'OIL-1', hsn: '1512', price: 190, qty: 2, gstRate: 5 }
    ],
    expected: {
      invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
        rows: [{ gstPercent: 5, line: 640, lineTax: 28.8 }, { gstPercent: 5, line: 380, lineTax: 17.1 }] },
      checkout: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 }
    }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', sku: 'OIL-2', hsn: '1508', price: 1120, qty: 2, gstRate: 5 }
    ],
    expected: {
      invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
        rows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }] },
      checkout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
    }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'TEA-1', hsn: '0902', price: 140, qty: 1, gstRate: 18 },
      { name: 'Sherbet', sku: 'SYRUP-1', hsn: '2106', price: 180, qty: 2, gstRate: 18 }
    ],
    expected: {
      invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
        rows: [{ gstPercent: 18, line: 140, lineTax: 25.2 }, { gstPercent: 18, line: 360, lineTax: 64.8 }] },
      checkout: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 }
    }
  }
];

for (const order of orders) {
  test(`CURRENT BEHAVIOUR: invoice figures for order #${order.id}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }))
    }, order.expected.invoice);
    assert.deepStrictEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total
    }, order.expected.checkout);
  });
}

function assertInvoiceMatchesCheckout(order) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    rows: invoiceFigures.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, gross: line, tax: lineTax }))
  }, {
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total,
    rows: checkoutFigures.lines.map(({ gstPercent, gross, tax }) => ({ gstPercent, gross, tax }))
  }, `invoice and checkout should match for order #${order.id}`);
}

for (const order of orders) {
  test(`FIXED BEHAVIOUR: invoice matches checkout for order #${order.id}`, () => {
    assertInvoiceMatchesCheckout(order);
  });
}

const seedDb = require('../data/db.json');

test('FIXED BEHAVIOUR: all eight seed orders match checkout', () => {
  assert.equal(seedDb.orders.length, 8);
  for (const order of seedDb.orders) {
    assertInvoiceMatchesCheckout(order);
  }
});

test('FIXED BEHAVIOUR: zero-item order totals stay zero', () => {
  const order = { items: [], coupon: 'SAVE10' };
  const result = invoice.computeInvoiceFigures(order);
  assertInvoiceMatchesCheckout(order);
  assert.deepStrictEqual({ subtotal: result.subtotal, discount: result.discount, tax: result.tax, total: result.total, rows: result.rows },
    { subtotal: 0, discount: 0, tax: 0, total: 0, rows: [] });
});

test('FIXED BEHAVIOUR: single no-coupon 12% item uses exact cents', () => {
  const order = { coupon: '', items: [{ hsn: '0405', price: 999.99, qty: 1 }] };
  const result = invoice.computeInvoiceFigures(order);
  assertInvoiceMatchesCheckout(order);
  assert.deepStrictEqual({ subtotal: result.subtotal, discount: result.discount, tax: result.tax, total: result.total,
    gstPercent: result.rows[0].gstPercent, lineTax: result.rows[0].lineTax },
    { subtotal: 999.99, discount: 0, tax: 120, total: 1119.99, gstPercent: 12, lineTax: 120 });
});

test('FIXED BEHAVIOUR: mixed GST slabs and capped SAVE10 match checkout to the paisa', () => {
  const order = {
    coupon: 'SAVE10',
    items: [
      { hsn: '1006', price: 1001.01, qty: 1 },
      { hsn: '0405', price: 999.99, qty: 1 },
      { hsn: '0902', price: 999, qty: 1 }
    ]
  };
  const result = invoice.computeInvoiceFigures(order);
  assertInvoiceMatchesCheckout(order);
  assert.deepStrictEqual({ subtotal: result.subtotal, discount: result.discount, tax: result.tax,
    cgst: result.cgst, sgst: result.sgst, total: result.total,
    rows: result.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })) },
    { subtotal: 3000, discount: 150, tax: 332.38, cgst: 166.19, sgst: 166.19, total: 3182.38,
      rows: [{ gstPercent: 5, lineTax: 47.55 }, { gstPercent: 12, lineTax: 114 }, { gstPercent: 18, lineTax: 170.83 }] });
});
