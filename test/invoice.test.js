'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function makeOrder(id, coupon, items) {
  return { id, coupon, items };
}

function summarizeInvoice(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total,
    lines: result.rows.map(({ hsn, gstPercent, lineTax }) => ({ hsn, gstPercent, lineTax }))
  };
}

function summarizePricing(result) {
  return {
    subtotal: result.subtotal,
    discount: result.discount,
    tax: result.tax,
    cgst: result.cgst,
    sgst: result.sgst,
    total: result.total
  };
}

test('CURRENT BEHAVIOUR: #1001 invoice uses supplied 5% and 12% rates without a coupon', () => {
  const order = makeOrder(1001, '', [
    { name: 'Toor Dal', price: 165, qty: 2, hsn: '0713', gstRate: 5 },
    { name: 'Table Butter', price: 260, qty: 1, hsn: '0405', gstRate: 12 }
  ]);

  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(summarizeInvoice(invoiceFigures), {
    subtotal: 590,
    discount: 0,
    tax: 47.7,
    cgst: 23.85,
    sgst: 23.85,
    total: 637.7,
    lines: [
      { hsn: '0713', gstPercent: 5, lineTax: 16.5 },
      { hsn: '0405', gstPercent: 12, lineTax: 31.2 }
    ]
  });
  assert.deepStrictEqual(summarizePricing(pricingFigures), {
    subtotal: 590,
    discount: 0,
    tax: 47.7,
    cgst: 23.85,
    sgst: 23.85,
    total: 637.7
  });
});

test('CURRENT BEHAVIOUR: #1002 invoice matches SAVE10 checkout discount and GST', () => {
  const order = makeOrder(1002, 'SAVE10', [
    { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
    { name: 'Sunflower Oil', price: 190, qty: 2, hsn: '1512', gstRate: 5 }
  ]);

  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(summarizeInvoice(invoiceFigures), {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    lines: [
      { hsn: '1006', gstPercent: 5, lineTax: 28.8 },
      { hsn: '1512', gstPercent: 5, lineTax: 17.1 }
    ]
  });
  assert.deepStrictEqual(summarizePricing(pricingFigures), {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9
  });
});

test('CURRENT BEHAVIOUR: #1004 invoice applies SAVE10 maxDiscount cap before tax', () => {
  const order = makeOrder(1004, 'SAVE10', [
    { name: 'Groundnut Oil', price: 1120, qty: 2, hsn: '1508', gstRate: 5 }
  ]);

  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(summarizeInvoice(invoiceFigures), {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    lines: [{ hsn: '1508', gstPercent: 5, lineTax: 104.5 }]
  });
  assert.deepStrictEqual(summarizePricing(pricingFigures), {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: #1008 no-coupon 18% lines produce matching invoice and pricing totals', () => {
  const order = makeOrder(1008, '', [
    { name: 'Packaged Tea', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
    { name: 'Sherbet Concentrate', price: 180, qty: 2, hsn: '2106', gstRate: 18 }
  ]);

  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(summarizeInvoice(invoiceFigures), {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    lines: [
      { hsn: '0902', gstPercent: 18, lineTax: 25.2 },
      { hsn: '2106', gstPercent: 18, lineTax: 64.8 }
    ]
  });
  assert.deepStrictEqual(summarizePricing(pricingFigures), {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590
  });
});

test('invoice reproduces checkout HSN GST and capped coupon totals without gstRate fields', () => {
  const order = makeOrder(1004, 'SAVE10', [
    { name: 'Groundnut Oil', price: 1120, qty: 2, hsn: '1508' }
  ]);

  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual(summarizeInvoice(invoiceFigures), {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    lines: [{ hsn: '1508', gstPercent: 5, lineTax: 104.5 }]
  });
  assert.deepStrictEqual(summarizeInvoice(invoiceFigures), {
    ...summarizePricing(pricingFigures),
    lines: [{ hsn: '1508', gstPercent: 5, lineTax: 104.5 }]
  });
});
