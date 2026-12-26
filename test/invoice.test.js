'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'order #1001 mixed 5% and 12% slabs without a coupon',
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: undefined, price: 640, qty: 1 },
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', gstRate: undefined, price: 450, qty: 1 }
    ],
    expectedCheckout: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rates: [5, 12] }
  },
  {
    name: 'order #1002 SAVE10 coupon',
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: undefined, price: 600, qty: 1 }
    ],
    expectedCheckout: { subtotal: 600, discount: 60, tax: 27, cgst: 13.5, sgst: 13.5, total: 567, rates: [5] }
  },
  {
    name: 'order #1004 SAVE10 at ₹2,240 with coupon cap',
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', gstRate: undefined, price: 1120, qty: 2 }
    ],
    expectedCheckout: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] }
  },
  {
    name: 'order #1008 all 18% slabs without a coupon',
    id: 1008,
    coupon: '',
    items: [
      { name: 'Coffee', sku: 'COF-001', hsn: '0901', gstRate: undefined, price: 900, qty: 1 }
    ],
    expectedCheckout: { subtotal: 900, discount: 0, tax: 162, cgst: 81, sgst: 81, total: 1062, rates: [18] }
  }
];

for (const sample of cases) {
  test(`invoice matches checkout for ${sample.name}`, () => {
    const order = { id: sample.id, coupon: sample.coupon, items: sample.items };
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(sample.items, sample.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rates: invoiceFigures.rows.map((row) => row.gstPercent)
    }, sample.expectedCheckout);
    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      rates: checkoutFigures.lines.map((line) => line.gstPercent)
    }, sample.expectedCheckout);
  });
}

test('invoice matches checkout GST, coupon discount, and total', () => {
  for (const sample of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures({
      id: sample.id,
      coupon: sample.coupon,
      items: sample.items
    });
    const checkoutFigures = pricing.computeTotals(sample.items, sample.coupon);

    assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal, sample.name);
    assert.equal(invoiceFigures.discount, checkoutFigures.discount, sample.name);
    assert.equal(invoiceFigures.tax, checkoutFigures.tax, sample.name);
    assert.equal(invoiceFigures.cgst, checkoutFigures.cgst, sample.name);
    assert.equal(invoiceFigures.sgst, checkoutFigures.sgst, sample.name);
    assert.equal(invoiceFigures.total, checkoutFigures.total, sample.name);
    assert.deepEqual(invoiceFigures.rows.map((row) => row.gstPercent),
      checkoutFigures.lines.map((line) => line.gstPercent), sample.name);
    assert.deepEqual(invoiceFigures.rows.map((row) => row.lineTax),
      checkoutFigures.lines.map((line) => line.tax), sample.name);
  }
});
