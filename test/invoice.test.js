'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function order(id, items, coupon) {
  return {
    id,
    date: '28/12/2021',
    customer: 'Characterization Customer',
    paymentMode: 'cash',
    status: 'completed',
    items,
    coupon
  };
}

const cases = [
  {
    name: 'FIXED BEHAVIOUR: order #1001 mixed 5% and 12% GST with no coupon',
    order: order(1001, [
      { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { id: 6, name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1 }
    ], ''),
    checkout: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 },
    currentInvoice: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      rows: [
        { gstPercent: 5, line: 640, lineTax: 32 },
        { gstPercent: 12, line: 450, lineTax: 54 }
      ]
    }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1002 SAVE10 discount is applied before tax',
    order: order(1002, [
      { id: 2, name: 'Dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 4 },
      { id: 8, name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 }
    ], 'SAVE10'),
    checkout: { subtotal: 800, discount: 80, tax: 52.38, cgst: 26.19, sgst: 26.19, total: 772.38 },
    currentInvoice: {
      subtotal: 800, discount: 80, tax: 52.38, cgst: 26.19, sgst: 26.19, total: 772.38,
      rows: [
        { gstPercent: 5, line: 660, lineTax: 29.7 },
        { gstPercent: 18, line: 140, lineTax: 22.68 }
      ]
    }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1004 SAVE10 applies the ₹150 checkout cap',
    order: order(1004, [
      { id: 5, name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ], 'SAVE10'),
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    currentInvoice: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }]
    }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1008 all 18% GST and no coupon matches checkout',
    order: order(1008, [
      { id: 9, name: 'Coffee', sku: 'BEV-002', hsn: '0901', price: 310, qty: 2 },
      { id: 12, name: 'Sherbet', sku: 'BEV-003', hsn: '2106', price: 180, qty: 1 }
    ], ''),
    checkout: { subtotal: 800, discount: 0, tax: 144, cgst: 72, sgst: 72, total: 944 },
    currentInvoice: {
      subtotal: 800, discount: 0, tax: 144, cgst: 72, sgst: 72, total: 944,
      rows: [
        { gstPercent: 18, line: 620, lineTax: 111.6 },
        { gstPercent: 18, line: 180, lineTax: 32.4 }
      ]
    }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const currentInvoice = invoice.computeInvoiceFigures(scenario.order);

    assert.deepEqual({
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    }, scenario.checkout);

    assert.deepEqual({
      subtotal: currentInvoice.subtotal,
      discount: currentInvoice.discount,
      tax: currentInvoice.tax,
      cgst: currentInvoice.cgst,
      sgst: currentInvoice.sgst,
      total: currentInvoice.total,
      rows: currentInvoice.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax }))
    }, scenario.currentInvoice);
  });
}

test('invoice matches checkout HSN tax, coupon discount, and totals', () => {
  for (const scenario of cases) {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const calculatedInvoice = invoice.computeInvoiceFigures(scenario.order);

    assert.deepEqual({
      subtotal: calculatedInvoice.subtotal,
      discount: calculatedInvoice.discount,
      tax: calculatedInvoice.tax,
      cgst: calculatedInvoice.cgst,
      sgst: calculatedInvoice.sgst,
      total: calculatedInvoice.total
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    }, `order #${scenario.order.id} invoice totals should match checkout`);

    assert.deepEqual(
      calculatedInvoice.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })),
      checkout.lines.map(({ gstPercent, tax }) => ({ gstPercent, lineTax: tax })),
      `order #${scenario.order.id} invoice line GST should match checkout`
    );
  }
});
