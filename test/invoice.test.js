'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'order 1001: 5% and 12% items, no coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
        { id: 2, name: 'Ghee', sku: 'DAI-001', hsn: '0405', price: 500, qty: 1, gstRate: 12 }
      ]
    },
    invoice: { subtotal: 1140, discount: 0, tax: 92, cgst: 46, sgst: 46, total: 1232, rowGst: [5, 12], rowTax: [32, 60] },
    checkout: { subtotal: 1140, discount: 0, tax: 92, cgst: 46, sgst: 46, total: 1232 }
  },
  {
    name: 'order 1002: SAVE10 on ₹600',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { id: 3, name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 600, qty: 1, gstRate: 18 }
      ]
    },
    invoice: { subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2, rowGst: [18], rowTax: [97.2] },
    checkout: { subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2 }
  },
  {
    name: 'order 1004: SAVE10 on ₹2,240 exceeds the ₹150 cap',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { id: 4, name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 1, gstRate: 5 },
        { id: 5, name: 'Ghee', sku: 'DAI-001', hsn: '0405', price: 1120, qty: 1, gstRate: 12 }
      ]
    },
    invoice: { subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65, rowGst: [5, 12], rowTax: [52.25, 125.4] },
    checkout: { subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65 }
  },
  {
    name: 'order 1008: all 18% items, no coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { id: 6, name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 1200, qty: 1, gstRate: 18 },
        { id: 7, name: 'Coffee', sku: 'BEV-002', hsn: '0901', price: 1040, qty: 1, gstRate: 18 }
      ]
    },
    invoice: { subtotal: 2240, discount: 0, tax: 403.2, cgst: 201.6, sgst: 201.6, total: 2643.2, rowGst: [18, 18], rowTax: [216, 187.2] },
    checkout: { subtotal: 2240, discount: 0, tax: 403.2, cgst: 201.6, sgst: 201.6, total: 2643.2 }
  }
];

for (const example of cases) {
  const label = example.order.id === 1002 || example.order.id === 1004
    ? 'invoice now matches checkout: '
    : 'CURRENT BEHAVIOUR: ';
  test(label + example.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(example.order);
    const checkoutTotals = pricing.computeTotals(example.order.items, example.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rowGst: invoiceFigures.rows.map(row => row.gstPercent),
      rowTax: invoiceFigures.rows.map(row => row.lineTax)
    }, example.invoice);
    assert.deepEqual({
      subtotal: checkoutTotals.subtotal,
      discount: checkoutTotals.discount,
      tax: checkoutTotals.tax,
      cgst: checkoutTotals.cgst,
      sgst: checkoutTotals.sgst,
      total: checkoutTotals.total
    }, example.checkout);
  });
}

for (const example of cases) {
  test('invoice matches checkout for order ' + example.order.id, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(example.order);
    const checkoutTotals = pricing.computeTotals(example.order.items, example.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total
    }, {
      subtotal: checkoutTotals.subtotal,
      discount: checkoutTotals.discount,
      tax: checkoutTotals.tax,
      cgst: checkoutTotals.cgst,
      sgst: checkoutTotals.sgst,
      total: checkoutTotals.total
    });
  });
}
