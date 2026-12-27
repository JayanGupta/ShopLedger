'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'FIXED BEHAVIOUR: order #1001 uses its 5% and 12% HSN slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
        { name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1 }
      ]
    },
    invoiceExpected: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      rows: [
        { gstPercent: 5, line: 640, lineTax: 32 },
        { gstPercent: 12, line: 450, lineTax: 54 }
      ]
    },
    checkoutExpected: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1002 applies SAVE10 to subtotal before its HSN GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
        { name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1 }
      ]
    },
    invoiceExpected: {
      subtotal: 1090, discount: 109, tax: 77.4, cgst: 38.7, sgst: 38.7, total: 1058.4,
      rows: [
        { gstPercent: 5, line: 640, lineTax: 28.8 },
        { gstPercent: 12, line: 450, lineTax: 48.6 }
      ]
    },
    checkoutExpected: { subtotal: 1090, discount: 109, tax: 77.4, cgst: 38.7, sgst: 38.7, total: 1058.4 }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1004 applies the ₹150 SAVE10 cap before HSN GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
      ]
    },
    invoiceExpected: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }]
    },
    checkoutExpected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1008 no-coupon 18% invoice matches checkout',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 },
        { name: 'Syrup', sku: 'BEV-002', hsn: '2106', price: 200, qty: 1 }
      ]
    },
    invoiceExpected: {
      subtotal: 340, discount: 0, tax: 61.2, cgst: 30.6, sgst: 30.6, total: 401.2,
      rows: [
        { gstPercent: 18, line: 140, lineTax: 25.2 },
        { gstPercent: 18, line: 200, lineTax: 36 }
      ]
    },
    checkoutExpected: { subtotal: 340, discount: 0, tax: 61.2, cgst: 30.6, sgst: 30.6, total: 401.2 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }))
    }, scenario.invoiceExpected);

    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total
    }, scenario.checkoutExpected);
  });
}


test('FIXED BEHAVIOUR: invoice total, GST and line slabs match checkout for all ticket orders', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rows: invoiceFigures.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }))
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      rows: checkoutFigures.lines.map((line) => ({
        gstPercent: line.gstPercent,
        line: line.gross,
        lineTax: line.tax
      }))
    }, `invoice must match checkout for order #${scenario.order.id}`);
  }
});




