'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function compare(order, expectedInvoice, expectedCheckout) {
  const actualInvoice = invoice.computeInvoiceFigures(order);
  const actualCheckout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(
    {
      subtotal: actualInvoice.subtotal,
      discount: actualInvoice.discount,
      tax: actualInvoice.tax,
      cgst: actualInvoice.cgst,
      sgst: actualInvoice.sgst,
      total: actualInvoice.total,
      rows: actualInvoice.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }))
    },
    expectedInvoice
  );
  assert.deepEqual(
    {
      subtotal: actualCheckout.subtotal,
      discount: actualCheckout.discount,
      tax: actualCheckout.tax,
      cgst: actualCheckout.cgst,
      sgst: actualCheckout.sgst,
      total: actualCheckout.total
    },
    expectedCheckout
  );
  return { actualInvoice, actualCheckout };
}

test('CURRENT BEHAVIOUR: order #1001 invoice calculates mixed 5% and 12% GST without a coupon', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'RICE-5', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { name: 'Ghee', sku: 'GHEE-12', hsn: '0405', price: 100, qty: 1, gstRate: 12 }
    ]
  };
  compare(order, {
    subtotal: 740, discount: 0, tax: 44, cgst: 22, sgst: 22, total: 784,
    rows: [{ gstPercent: 5, line: 640, lineTax: 32 }, { gstPercent: 12, line: 100, lineTax: 12 }]
  }, {
    subtotal: 740, discount: 0, tax: 44, cgst: 22, sgst: 22, total: 784
  });
});

test('order #1002 invoice applies SAVE10 to subtotal before tax', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [{ name: 'Tea', sku: 'TEA-18', hsn: '0902', price: 600, qty: 1, gstRate: 18 }]
  };
  const { actualInvoice, actualCheckout } = compare(order, {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2,
    rows: [{ gstPercent: 18, line: 600, lineTax: 97.2 }]
  }, {
    subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2
  });
  assert.equal(actualInvoice.discount, actualCheckout.discount);
  assert.equal(actualInvoice.tax, actualCheckout.tax);
});

test('order #1004 invoice applies the SAVE10 ₹150 cap before GST', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Groundnut Oil', sku: 'OIL-5', hsn: '1508', price: 1120, qty: 2, gstRate: 5 }]
  };
  const { actualInvoice, actualCheckout } = compare(order, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    rows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }]
  }, {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5
  });
  assert.equal(actualInvoice.discount, 150);
  assert.equal(actualCheckout.discount, 150);
});

test('CURRENT BEHAVIOUR: order #1008 invoice calculates all 18% GST without a coupon', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'TEA-18', hsn: '0902', price: 600, qty: 1, gstRate: 18 },
      { name: 'Coffee', sku: 'COFFEE-18', hsn: '0901', price: 400, qty: 1, gstRate: 18 }
    ]
  };
  compare(order, {
    subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180,
    rows: [{ gstPercent: 18, line: 600, lineTax: 108 }, { gstPercent: 18, line: 400, lineTax: 72 }]
  }, {
    subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180
  });
});

test('invoice matches checkout HSN tax and capped pre-tax coupon totals', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', sku: 'OIL-5A', hsn: '1508', price: 1120, qty: 1 },
      { name: 'Sunflower Oil', sku: 'OIL-5B', hsn: '1512', price: 1120, qty: 1 }
    ]
  };
  const expected = pricing.computeTotals(order.items, order.coupon);
  const actual = invoice.computeInvoiceFigures(order);

  assert.equal(actual.subtotal, expected.subtotal);
  assert.equal(actual.discount, expected.discount);
  assert.equal(actual.tax, expected.tax);
  assert.equal(actual.cgst, expected.cgst);
  assert.equal(actual.sgst, expected.sgst);
  assert.equal(actual.total, expected.total);
  assert.deepEqual(actual.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
    expected.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax })));
});
