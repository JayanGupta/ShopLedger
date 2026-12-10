'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const scenarios = [
  {
    name: 'order #1001 mixed 5% and 12% HSN items without a coupon',
    coupon: '',
    items: [
      { id: 2, name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', price: 165, qty: 1, gstRate: null },
      { id: 6, name: 'A2 Gir Cow Ghee 500ml', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1, gstRate: null }
    ],
    checkout: { subtotal: 615, discount: 0, tax: 62.25, cgst: 31.13, sgst: 31.12, total: 677.25, rates: [5, 12], lineTaxes: [8.25, 54] },
    invoice: { subtotal: 615, discount: 0, tax: 62.25, cgst: 31.13, sgst: 31.12, total: 677.25, rates: [5, 12], lineTaxes: [8.25, 54] }
  },
  {
    name: 'order #1002 SAVE10 on a 5% HSN basket',
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: null },
      { id: 4, name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2, gstRate: null }
    ],
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5], lineTaxes: [28.8, 17.1] },
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5], lineTaxes: [28.8, 17.1] }
  },
  {
    name: 'order #1004 SAVE10 reaches the ₹150 cap',
    coupon: 'SAVE10',
    items: [
      { id: 5, name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: null }
    ],
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5], lineTaxes: [104.5] },
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5], lineTaxes: [104.5] }
  },
  {
    name: 'order #1008 all 18% HSN items without a coupon',
    coupon: '',
    items: [
      { id: 8, name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1, gstRate: null },
      { id: 12, name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2, gstRate: null }
    ],
    checkout: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18, 18], lineTaxes: [25.2, 64.8] },
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18, 18], lineTaxes: [25.2, 64.8] }
  }
];

function summary(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    rates: figures.rows ? figures.rows.map((row) => row.gstPercent) : figures.lines.map((line) => line.gstPercent),
    lineTaxes: figures.rows ? figures.rows.map((row) => row.lineTax) : figures.lines.map((line) => line.tax)
  };
}

for (const scenario of scenarios) {
  test(`CURRENT BEHAVIOUR: ${scenario.name}`, () => {
    const order = { id: Number(scenario.name.match(/#(\d+)/)[1]), items: scenario.items, coupon: scenario.coupon };
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(summary(checkoutFigures), scenario.checkout);
    assert.deepEqual(summary(invoiceFigures), scenario.invoice);
  });
}

test('invoice mirrors checkout totals and HSN GST for every characterized basket', () => {
  for (const scenario of scenarios) {
    const order = { id: Number(scenario.name.match(/#(\d+)/)[1]), items: scenario.items, coupon: scenario.coupon };
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(summary(invoiceFigures), summary(checkoutFigures), scenario.name);
  }
});
