'use strict';

const test = require('node:test');
const assert = require('node:assert');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Persisted order lines have no gstRate. Null keeps the field explicit while
// exercising today's invoice fallback and checkout HSN lookup behavior.
const cases = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2, gstRate: null },
      { name: 'Pasteurized Table Butter 500g', sku: 'DRY-002', hsn: '0405', price: 260, qty: 1, gstRate: null }
    ],
    invoiceExpected: { subtotal: 590, discount: 0, tax: 47.7, total: 637.7, gstPercents: [5, 12] },
    checkoutExpected: { subtotal: 590, discount: 0, tax: 47.7, total: 637.7 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: null },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2, gstRate: null }
    ],
    invoiceExpected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, gstPercents: [5, 5] },
    checkoutExpected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: null }
    ],
    invoiceExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, gstPercents: [5] },
    checkoutExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1, gstRate: null },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2, gstRate: null }
    ],
    invoiceExpected: { subtotal: 500, discount: 0, tax: 90, total: 590, gstPercents: [18, 18] },
    checkoutExpected: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const order of cases) {
  test(`FIXED BEHAVIOUR: invoice figures for order #${order.id} (${order.coupon || 'no coupon'})`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        total: invoiceFigures.total,
        gstPercents: invoiceFigures.rows.map(row => row.gstPercent)
      },
      order.invoiceExpected
    );
    assert.deepStrictEqual(
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        total: checkoutFigures.total
      },
      order.checkoutExpected
    );
  });
}

for (const order of cases) {
  test(`INVOICE SHOULD MATCH CHECKOUT: order #${order.id} (${order.coupon || 'no coupon'})`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepStrictEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        total: invoiceFigures.total
      },
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        total: checkoutFigures.total
      }
    );
    assert.deepStrictEqual(
      invoiceFigures.rows.map(row => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkoutFigures.lines.map(line => ({ gstPercent: line.gstPercent, lineTax: line.tax }))
    );
  });
}
