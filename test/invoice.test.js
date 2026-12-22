'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'INVOICE MATCHES CHECKOUT: order 1001 uses 5% and 12% HSN slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: undefined },
        { name: 'Ghee', sku: 'DAI-001', hsn: '0405', price: 350, qty: 2, gstRate: undefined }
      ]
    },
    invoiceExpected: { subtotal: 1340, discount: 0, tax: 116, cgst: 58, sgst: 58, total: 1456, rates: [5, 12] },
    checkoutExpected: { subtotal: 1340, discount: 0, tax: 116, total: 1456 }
  },
  {
    name: 'INVOICE MATCHES CHECKOUT: order 1002 applies SAVE10 before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 1000, qty: 1, gstRate: undefined }
      ]
    },
    invoiceExpected: { subtotal: 1000, discount: 100, tax: 45, cgst: 22.5, sgst: 22.5, total: 945, rates: [5] },
    checkoutExpected: { subtotal: 1000, discount: 100, tax: 45, total: 945 }
  },
  {
    name: 'INVOICE MATCHES CHECKOUT: order 1004 applies SAVE10 cap before GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 2240, qty: 1, gstRate: undefined }
      ]
    },
    invoiceExpected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] },
    checkoutExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'INVOICE MATCHES CHECKOUT: order 1008 uses 18% GST with no coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2, gstRate: undefined },
        { name: 'Coffee', sku: 'BEV-002', hsn: '0901', price: 165, qty: 2, gstRate: undefined }
      ]
    },
    invoiceExpected: { subtotal: 610, discount: 0, tax: 109.8, cgst: 54.9, sgst: 54.9, total: 719.8, rates: [18, 18] },
    checkoutExpected: { subtotal: 610, discount: 0, tax: 109.8, total: 719.8 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const actual = invoice.computeInvoiceFigures(scenario.order);
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total,
      rates: actual.rows.map((row) => row.gstPercent)
    }, scenario.invoiceExpected);
    assert.deepEqual({
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total
    }, scenario.checkoutExpected);
  });
}

test('Invoice matches checkout GST slabs, capped pre-tax discount, and totals', () => {
  for (const scenario of cases) {
    const actual = invoice.computeInvoiceFigures(scenario.order);
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      total: actual.total
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total
    }, 'order #' + scenario.order.id);
    assert.deepEqual(actual.rows.map((row) => ({ rate: row.gstPercent, tax: row.lineTax })),
      checkout.lines.map((line) => ({ rate: line.gstPercent, tax: line.tax })),
      'line GST for order #' + scenario.order.id);
  }
});
