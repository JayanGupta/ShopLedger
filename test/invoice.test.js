'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'FIXED BEHAVIOUR: order 1001 follows its 18% and 5% HSN slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2 },
        { name: 'Toor dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2 }
      ]
    },
    invoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, gst: [18, 5] },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9, gst: [18, 5] }
  },
  {
    name: 'FIXED BEHAVIOUR: order 1002 applies SAVE10 to the subtotal before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
        { name: 'Sunflower oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
      ]
    },
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gst: [5, 5] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, gst: [5, 5] }
  },
  {
    name: 'FIXED BEHAVIOUR: order 1004 applies the SAVE10 cap before GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Groundnut oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
      ]
    },
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gst: [5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, gst: [5] }
  },
  {
    name: 'FIXED BEHAVIOUR: order 1008 remains aligned at the 18% slab',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 },
        { name: 'Kokum sherbet', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2 }
      ]
    },
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gst: [18, 18] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590, gst: [18, 18] }
  }
];

for (const item of cases) {
  test(item.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(item.order);
    const checkoutFigures = pricing.computeTotals(item.order.items, item.order.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total,
        gst: invoiceFigures.rows.map((row) => row.gstPercent)
      },
      item.invoice
    );
    assert.deepEqual(
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        total: checkoutFigures.total,
        gst: checkoutFigures.lines.map((line) => line.gstPercent)
      },
      item.checkout
    );
  });
}

test('invoice matches checkout HSN GST and capped coupon totals', () => {
  for (const item of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(item.order);
    const checkoutFigures = pricing.computeTotals(item.order.items, item.order.coupon);

    assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal, item.name);
    assert.equal(invoiceFigures.discount, checkoutFigures.discount, item.name);
    assert.equal(invoiceFigures.tax, checkoutFigures.tax, item.name);
    assert.equal(invoiceFigures.total, checkoutFigures.total, item.name);
    assert.deepEqual(
      invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkoutFigures.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax })),
      item.name
    );
  }
});
