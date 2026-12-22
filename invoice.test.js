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
      { name: 'Rice', sku: 'GRN-001', price: 500, qty: 1, hsn: '1006', gstRate: undefined },
      { name: 'Ghee', sku: 'DRY-001', price: 500, qty: 1, hsn: '0405', gstRate: undefined }
    ],
    invoiceExpected: { subtotal: 1000, discount: 0, tax: 85, cgst: 42.5, sgst: 42.5, total: 1085, gstPercents: [5, 12], lineTaxes: [25, 60] },
    checkoutExpected: { subtotal: 1000, discount: 0, tax: 85, total: 1085, gstPercents: [5, 12], lineTaxes: [25, 60] }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'GRN-001', price: 1000, qty: 1, hsn: '1006', gstRate: undefined }
    ],
    invoiceExpected: { subtotal: 1000, discount: 100, tax: 45, cgst: 22.5, sgst: 22.5, total: 945, gstPercents: [5], lineTaxes: [45] },
    checkoutExpected: { subtotal: 1000, discount: 100, tax: 45, total: 945, gstPercents: [5], lineTaxes: [45] }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'GRN-001', price: 1000, qty: 1, hsn: '1006', gstRate: undefined },
      { name: 'Sunflower Oil', sku: 'OIL-001', price: 1240, qty: 1, hsn: '1512', gstRate: undefined }
    ],
    invoiceExpected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gstPercents: [5, 5], lineTaxes: [46.65, 57.85] },
    checkoutExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, gstPercents: [5, 5], lineTaxes: [46.65, 57.85] }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'BEV-001', price: 500, qty: 1, hsn: '0902', gstRate: undefined },
      { name: 'Coffee', sku: 'BEV-002', price: 500, qty: 1, hsn: '0901', gstRate: undefined }
    ],
    invoiceExpected: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180, gstPercents: [18, 18], lineTaxes: [90, 90] },
    checkoutExpected: { subtotal: 1000, discount: 0, tax: 180, total: 1180, gstPercents: [18, 18], lineTaxes: [90, 90] }
  }
];

for (const order of orders) {
  test(`CURRENT BEHAVIOUR: invoice figures for order #${order.id}`, () => {
    const invoiced = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(
      {
        subtotal: invoiced.subtotal,
        discount: invoiced.discount,
        tax: invoiced.tax,
        cgst: invoiced.cgst,
        sgst: invoiced.sgst,
        total: invoiced.total,
        gstPercents: invoiced.rows.map((row) => row.gstPercent),
        lineTaxes: invoiced.rows.map((row) => row.lineTax)
      },
      order.invoiceExpected
    );
    assert.deepEqual(
      {
        subtotal: billed.subtotal,
        discount: billed.discount,
        tax: billed.tax,
        total: billed.total,
        gstPercents: billed.lines.map((line) => line.gstPercent),
        lineTaxes: billed.lines.map((line) => line.tax)
      },
      order.checkoutExpected
    );
  });
}

test('CORRECT BEHAVIOUR: invoice matches checkout for order #1004 with capped SAVE10', () => {
  const order = orders.find((candidate) => candidate.id === 1004);
  const invoiced = invoice.computeInvoiceFigures(order);
  const billed = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(
    {
      subtotal: invoiced.subtotal,
      discount: invoiced.discount,
      tax: invoiced.tax,
      total: invoiced.total,
      gstPercents: invoiced.rows.map((row) => row.gstPercent),
      lineTaxes: invoiced.rows.map((row) => row.lineTax)
    },
    {
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      total: billed.total,
      gstPercents: billed.lines.map((line) => line.gstPercent),
      lineTaxes: billed.lines.map((line) => line.tax)
    }
  );
});
