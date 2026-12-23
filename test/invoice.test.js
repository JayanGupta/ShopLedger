'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: order 1001 invoice uses per-line HSN GST rates',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Unpolished Toor Dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2, gstRate: undefined },
        { name: 'A2 Gir Cow Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1, gstRate: undefined }
      ]
    },
    expectedInvoice: { subtotal: 780, discount: 0, tax: 70.5, cgst: 35.25, sgst: 35.25, total: 850.5, gstPercents: [5, 12] },
    expectedCheckout: { subtotal: 780, discount: 0, tax: 70.5, total: 850.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1002 invoice applies SAVE10 before HSN GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Indrayani Basmati Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: undefined },
        { name: 'Cold-Pressed Sunflower Oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2, gstRate: undefined }
      ]
    },
    expectedInvoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gstPercents: [5, 5] },
    expectedCheckout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1004 invoice respects the SAVE10 ₹150 cap',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Cold-Pressed Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: undefined }
      ]
    },
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gstPercents: [5] },
    expectedCheckout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1008 totals match where both items use the 18% default',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Assam CTC Masala Chai', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1, gstRate: undefined },
        { name: 'Kokum Sherbet Concentrate', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2, gstRate: undefined }
      ]
    },
    expectedInvoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gstPercents: [18, 18] },
    expectedCheckout: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const actualInvoice = invoice.computeInvoiceFigures(scenario.order);
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: actualInvoice.subtotal,
      discount: actualInvoice.discount,
      tax: actualInvoice.tax,
      cgst: actualInvoice.cgst,
      sgst: actualInvoice.sgst,
      total: actualInvoice.total,
      gstPercents: actualInvoice.rows.map((row) => row.gstPercent)
    }, scenario.expectedInvoice);

    assert.deepEqual({
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total
    }, scenario.expectedCheckout);
  });
}

test('invoice figures match checkout totals and per-line GST after discounts', () => {
  for (const scenario of cases) {
    const actualInvoice = invoice.computeInvoiceFigures(scenario.order);
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: actualInvoice.subtotal,
      discount: actualInvoice.discount,
      tax: actualInvoice.tax,
      cgst: actualInvoice.cgst,
      sgst: actualInvoice.sgst,
      total: actualInvoice.total,
      lines: actualInvoice.rows.map((row) => ({ gstPercent: row.gstPercent, tax: row.lineTax }))
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total,
      lines: checkout.lines.map((line) => ({ gstPercent: line.gstPercent, tax: line.tax }))
    }, `order #${scenario.order.id}`);
  }
});
