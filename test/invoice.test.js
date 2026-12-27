'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Persisted order lines contain HSN but no gstRate; pricing resolves the HSN slab.
const cases = [
  {
    name: 'FIXED BEHAVIOUR: order #1001 mixed 5% and 12% items without a coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006', gstRate: undefined },
        { name: 'Ghee', sku: 'DAI-001', price: 200, qty: 1, hsn: '0405', gstRate: undefined }
      ]
    },
    expected: { subtotal: 840, discount: 0, tax: 56, cgst: 28, sgst: 28, total: 896, rates: [5, 12], lineTaxes: [32, 24] }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1002 SAVE10 applies before tax',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', sku: 'GRN-001', price: 600, qty: 1, hsn: '1006', gstRate: undefined },
        { name: 'Ghee', sku: 'DAI-001', price: 400, qty: 1, hsn: '0405', gstRate: undefined }
      ]
    },
    expected: { subtotal: 1000, discount: 100, tax: 70.2, cgst: 35.1, sgst: 35.1, total: 970.2, rates: [5, 12], lineTaxes: [27, 43.2] }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1004 SAVE10 uses its ₹150 cap before tax',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice A', sku: 'GRN-001', price: 1120, qty: 1, hsn: '1006', gstRate: undefined },
        { name: 'Rice B', sku: 'GRN-002', price: 1120, qty: 1, hsn: '1006', gstRate: undefined }
      ]
    },
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5, 5], lineTaxes: [52.25, 52.25] }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1008 all 18% items without a coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', sku: 'TEA-001', price: 300, qty: 1, hsn: '0902', gstRate: undefined },
        { name: 'Coffee', sku: 'COF-001', price: 200, qty: 1, hsn: '0901', gstRate: undefined }
      ]
    },
    expected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18, 18], lineTaxes: [54, 36] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const expectedTotals = {
      subtotal: scenario.expected.subtotal,
      discount: scenario.expected.discount,
      tax: scenario.expected.tax,
      cgst: scenario.expected.cgst,
      sgst: scenario.expected.sgst,
      total: scenario.expected.total
    };

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total
      },
      expectedTotals
    );
    assert.deepEqual(
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        cgst: checkoutFigures.cgst,
        sgst: checkoutFigures.sgst,
        total: checkoutFigures.total
      },
      expectedTotals
    );
    assert.deepEqual(invoiceFigures.rows.map((row) => row.gstPercent), scenario.expected.rates);
    assert.deepEqual(invoiceFigures.rows.map((row) => row.lineTax), scenario.expected.lineTaxes);
    assert.deepEqual(
      invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkoutFigures.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax }))
    );
  });
}
