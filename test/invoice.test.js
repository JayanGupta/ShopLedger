'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Persisted order lines retain HSN but currently have no gstRate property.
const cases = [
  {
    name: 'invoice matches checkout for order #1001 mixed 5% and 12% lines',
    order: { id: 1001, coupon: '', items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: undefined, price: 100, qty: 1 },
      { name: 'Ghee', sku: 'DAI-001', hsn: '0405', gstRate: undefined, price: 200, qty: 1 }
    ] },
    expectedInvoice: {
      subtotal: 300, discount: 0, tax: 29, cgst: 14.5, sgst: 14.5, total: 329,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 100, gstPercent: 5, line: 100, lineTax: 5 },
        { name: 'Ghee', sku: 'DAI-001', hsn: '0405', qty: 1, price: 200, gstPercent: 12, line: 200, lineTax: 24 }
      ]
    },
    expectedCheckout: { subtotal: 300, discount: 0, tax: 29, total: 329 }
  },
  {
    name: 'invoice matches checkout SAVE10 totals and GST for order #1002',
    order: { id: 1002, coupon: 'SAVE10', items: [
      { name: 'Dal', sku: 'GRN-002', hsn: '0713', gstRate: undefined, price: 400, qty: 1 },
      { name: 'Ghee', sku: 'DAI-001', hsn: '0405', gstRate: undefined, price: 200, qty: 1 }
    ] },
    expectedInvoice: {
      subtotal: 600, discount: 60, tax: 39.6, cgst: 19.8, sgst: 19.8, total: 579.6,
      rows: [
        { name: 'Dal', sku: 'GRN-002', hsn: '0713', qty: 1, price: 400, gstPercent: 5, line: 400, lineTax: 18 },
        { name: 'Ghee', sku: 'DAI-001', hsn: '0405', qty: 1, price: 200, gstPercent: 12, line: 200, lineTax: 21.6 }
      ]
    },
    expectedCheckout: { subtotal: 600, discount: 60, tax: 39.6, total: 579.6 }
  },
  {
    name: 'invoice matches checkout SAVE10 cap and GST for order #1004',
    order: { id: 1004, coupon: 'SAVE10', items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: undefined, price: 1400, qty: 1 },
      { name: 'Ghee', sku: 'DAI-001', hsn: '0405', gstRate: undefined, price: 840, qty: 1 }
    ] },
    expectedInvoice: {
      subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 1400, gstPercent: 5, line: 1400, lineTax: 65.31 },
        { name: 'Ghee', sku: 'DAI-001', hsn: '0405', qty: 1, price: 840, gstPercent: 12, line: 840, lineTax: 94.05 }
      ]
    },
    expectedCheckout: { subtotal: 2240, discount: 150, tax: 159.36, total: 2249.36 }
  },
  {
    name: 'invoice matches checkout for order #1008 all-18% lines without a coupon',
    order: { id: 1008, coupon: '', items: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', gstRate: undefined, price: 300, qty: 1 },
      { name: 'Syrup', sku: 'BEV-002', hsn: '2106', gstRate: undefined, price: 200, qty: 1 }
    ] },
    expectedInvoice: {
      subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
      rows: [
        { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 300, gstPercent: 18, line: 300, lineTax: 54 },
        { name: 'Syrup', sku: 'BEV-002', hsn: '2106', qty: 1, price: 200, gstPercent: 18, line: 200, lineTax: 36 }
      ]
    },
    expectedCheckout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    assert.deepEqual(invoiceFigures, scenario.expectedInvoice);
    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total
    }, scenario.expectedCheckout);
  });
}

test('FIX TARGET: invoice figures and GST line breakdown match checkout for all ticket orders', async (t) => {
  for (const scenario of cases) {
    await t.test('order #' + scenario.order.id, () => {
      const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
      const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
      assert.deepEqual({
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total,
        lines: invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax }))
      }, {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        cgst: checkoutFigures.cgst,
        sgst: checkoutFigures.sgst,
        total: checkoutFigures.total,
        lines: checkoutFigures.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax }))
      });
    });
  }
});