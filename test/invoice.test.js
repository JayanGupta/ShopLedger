'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const scenarios = [
  {
    name: 'CURRENT BEHAVIOUR: order #1001 matches checkout HSN rates without coupon',
    orderId: 1001,
    coupon: '',
    items: [
      { name: 'Tea', hsn: '0902', price: 140, qty: 2 },
      { name: 'Dal', hsn: '0713', price: 165, qty: 2 }
    ],
    invoiceExpected: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, rates: [18, 5], lineTaxes: [50.4, 16.5] }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1002 SAVE10 discount matches checkout',
    orderId: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', hsn: '1006', price: 640, qty: 1 },
      { name: 'Oil', hsn: '1512', price: 190, qty: 2 }
    ],
    invoiceExpected: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5], lineTaxes: [28.8, 17.1] }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1004 SAVE10 discount matches checkout cap',
    orderId: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Oil', hsn: '1508', price: 1120, qty: 2 }],
    invoiceExpected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5], lineTaxes: [104.5] }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1008 all 18% slabs without coupon',
    orderId: 1008,
    coupon: '',
    items: [
      { name: 'Tea', hsn: '0902', price: 140, qty: 1 },
      { name: 'Syrup', hsn: '2106', price: 180, qty: 2 }
    ],
    invoiceExpected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18, 18], lineTaxes: [25.2, 64.8] }
  }
];

for (const scenario of scenarios) {
  test(scenario.name, () => {
    const order = { id: scenario.orderId, coupon: scenario.coupon, items: scenario.items.map(item => ({ ...item })) };
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const pricingFigures = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(
      { subtotal: invoiceFigures.subtotal, discount: invoiceFigures.discount, tax: invoiceFigures.tax, cgst: invoiceFigures.cgst, sgst: invoiceFigures.sgst, total: invoiceFigures.total, rates: invoiceFigures.rows.map(row => row.gstPercent), lineTaxes: invoiceFigures.rows.map(row => row.lineTax) },
      scenario.invoiceExpected
    );
    assert.equal(pricingFigures.subtotal, scenario.invoiceExpected.subtotal);
  });
}

test('invoice matches checkout for HSN slabs and capped pre-tax SAVE10 discount', () => {
  const items = [
    { name: 'Rice', sku: 'RICE', hsn: '1006', price: 1120, qty: 2 },
    { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 500, qty: 1 }
  ];
  const coupon = 'SAVE10';
  const order = { id: 2001, coupon, items: items.map(item => ({ ...item })) };
  const expected = pricing.computeTotals(items, coupon);
  const actual = invoice.computeInvoiceFigures(order);
  assert.deepEqual(
    { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, cgst: actual.cgst, sgst: actual.sgst, total: actual.total, rates: actual.rows.map(row => row.gstPercent), lineTaxes: actual.rows.map(row => row.lineTax) },
    { subtotal: expected.subtotal, discount: expected.discount, tax: expected.tax, cgst: expected.cgst, sgst: expected.sgst, total: expected.total, rates: expected.lines.map(line => line.gstPercent), lineTaxes: expected.lines.map(line => line.tax) }
  );
});


