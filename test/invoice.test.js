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
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1 }
    ],
    expectedInvoice: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rates: [5, 12] },
    expectedCheckout: { subtotal: 1090, discount: 0, tax: 86, total: 1176, rates: [5, 12] }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Tea', sku: 'TEA-001', hsn: '0902', price: 600, qty: 1 }
    ],
    expectedInvoice: { subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2, rates: [18] },
    expectedCheckout: { subtotal: 600, discount: 60, tax: 97.2, total: 637.2, rates: [18] }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ],
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] },
    expectedCheckout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5] }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'TEA-001', hsn: '0902', price: 250, qty: 1 }
    ],
    expectedInvoice: { subtotal: 250, discount: 0, tax: 45, cgst: 22.5, sgst: 22.5, total: 295, rates: [18] },
    expectedCheckout: { subtotal: 250, discount: 0, tax: 45, total: 295, rates: [18] }
  }
];

for (const order of orders) {
  test(`CURRENT BEHAVIOUR: invoice figures for order #${order.id}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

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
      order.expectedInvoice
    );
    assert.deepEqual(
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        total: checkoutFigures.total,
        rates: checkoutFigures.lines.map((line) => line.gstPercent)
      },
      order.expectedCheckout
    );
  });
}

test('invoice matches checkout GST, discount, and totals across ticket orders', () => {
  for (const order of orders) {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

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
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        cgst: checkoutFigures.cgst,
        sgst: checkoutFigures.sgst,
        total: checkoutFigures.total,
        rates: checkoutFigures.lines.map((line) => line.gstPercent)
      }
    );
  }
});
