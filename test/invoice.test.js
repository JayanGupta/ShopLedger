'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: order 1001 mixed 5% and 12% slabs without coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [item('Rice', 640, 1, '1006', 5), item('Ghee', 450, 1, '0405', 12)]
    },
    expectedPricing: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 },
    expectedInvoice: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rowRates: [5, 12] }
  },
  {
    name: 'FIXED BEHAVIOUR: order 1002 SAVE10 on mixed 5% lines',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [item('Rice', 640, 1, '1006', 5), item('Sunflower oil', 190, 2, '1512', 5)]
    },
    expectedPricing: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    expectedInvoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rowRates: [5, 5] }
  },
  {
    name: 'FIXED BEHAVIOUR: order 1004 SAVE10 respects ₹150 cap',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [item('Groundnut oil', 1120, 2, '1508', 5)]
    },
    expectedPricing: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rowRates: [5] }
  },
  {
    name: 'CURRENT BEHAVIOUR: order 1008 all 18% without coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [item('Tea', 140, 1, '0902', 18), item('Kokum concentrate', 180, 2, '2106', 18)]
    },
    expectedPricing: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    expectedInvoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rowRates: [18, 18] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const printed = invoice.computeInvoiceFigures(scenario.order);

    assert.deepEqual(
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map((key) => [key, checkout[key]])),
      scenario.expectedPricing
    );
    assert.deepEqual(
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map((key) => [key, printed[key]])),
      Object.fromEntries(Object.entries(scenario.expectedInvoice).filter(([key]) => key !== 'rowRates'))
    );
    assert.deepEqual(printed.rows.map((row) => row.gstPercent), scenario.expectedInvoice.rowRates);
  });
}

test('INVOICE MATCHES CHECKOUT: HSN slabs, capped pre-tax discounts, and totals', () => {
  for (const scenario of cases) {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const printed = invoice.computeInvoiceFigures(scenario.order);

    assert.deepEqual(
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map((key) => [key, printed[key]])),
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map((key) => [key, checkout[key]])),
      scenario.name
    );
    assert.deepEqual(printed.rows.map((row) => row.gstPercent), checkout.lines.map((line) => line.gstPercent), scenario.name);
    assert.deepEqual(printed.rows.map((row) => row.lineTax), checkout.lines.map((line) => line.tax), scenario.name);
  }
});
