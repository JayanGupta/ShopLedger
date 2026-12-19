'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'order #1001: 5% and 18% lines, no coupon',
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', gstRate: null, price: 140, qty: 2 },
      { name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', gstRate: null, price: 165, qty: 2 }
    ],
    expectedInvoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, gst: [18, 5] }
  },
  {
    name: 'order #1002: SAVE10',
    coupon: 'SAVE10',
    items: [
      { name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', gstRate: null, price: 640, qty: 1 },
      { name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', gstRate: null, price: 190, qty: 2 }
    ],
    expectedInvoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gst: [5, 5] }
  },
  {
    name: 'order #1004: SAVE10 on ₹2,240 (checkout cap applies)',
    coupon: 'SAVE10',
    items: [
      { name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', gstRate: null, price: 1120, qty: 2 }
    ],
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gst: [5] }
  },
  {
    name: 'order #1008: all 18%, no coupon',
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', gstRate: null, price: 140, qty: 1 },
      { name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', gstRate: null, price: 180, qty: 2 }
    ],
    expectedInvoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gst: [18, 18] }
  }
];

for (const scenario of cases) {
  test(`Invoice checkout figures: ${scenario.name}`, () => {
    const order = { id: scenario.name, coupon: scenario.coupon, items: scenario.items };
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total,
        gst: invoiceFigures.rows.map(row => row.gstPercent)
      },
      scenario.expectedInvoice
    );
    assert.equal(typeof checkoutFigures.total, 'number');
  });
}

for (const scenario of cases) {
  test(`Invoice matches checkout: ${scenario.name}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures({ coupon: scenario.coupon, items: scenario.items });
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total
      },
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        cgst: checkoutFigures.cgst,
        sgst: checkoutFigures.sgst,
        total: checkoutFigures.total
      }
    );
    assert.deepEqual(invoiceFigures.rows.map(row => row.gstPercent), checkoutFigures.lines.map(line => line.gstPercent));
    assert.deepEqual(invoiceFigures.rows.map(row => row.lineTax), checkoutFigures.lines.map(line => line.tax));
  });
}
