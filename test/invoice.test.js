'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const orders = [
  {
    name: 'REGRESSION: order #1001 invoice matches 5% and 12% checkout GST without a coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
        { name: 'Ghee', price: 450, qty: 1, hsn: '0405', gstRate: 12 }
      ]
    },
    invoiceExpected: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 },
    checkoutExpected: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    name: 'REGRESSION: order #1002 invoice applies SAVE10 before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', price: 640, qty: 1, hsn: '1006', gstRate: 5 },
        { name: 'Tea', price: 140, qty: 1, hsn: '0902', gstRate: 18 }
      ]
    },
    invoiceExpected: { subtotal: 780, discount: 78, tax: 51.48, cgst: 25.74, sgst: 25.74, total: 753.48 },
    checkoutExpected: { subtotal: 780, discount: 78, tax: 51.48, total: 753.48 }
  },
  {
    name: 'REGRESSION: order #1004 invoice applies the SAVE10 ₹150 cap before GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', price: 1120, qty: 1, hsn: '1006', gstRate: 5 },
        { name: 'Tea', price: 1120, qty: 1, hsn: '0902', gstRate: 18 }
      ]
    },
    invoiceExpected: { subtotal: 2240, discount: 150, tax: 240.35, cgst: 120.18, sgst: 120.17, total: 2330.35 },
    checkoutExpected: { subtotal: 2240, discount: 150, tax: 240.35, total: 2330.35 }
  },
  {
    name: 'REGRESSION: order #1008 invoice matches 18% checkout GST without a coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', price: 140, qty: 1, hsn: '0902', gstRate: 18 },
        { name: 'Coffee', price: 450, qty: 1, hsn: '0901', gstRate: 18 }
      ]
    },
    invoiceExpected: { subtotal: 590, discount: 0, tax: 106.2, cgst: 53.1, sgst: 53.1, total: 696.2 },
    checkoutExpected: { subtotal: 590, discount: 0, tax: 106.2, total: 696.2 }
  }
];

for (const fixture of orders) {
  test(fixture.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(fixture.order);
    const checkoutFigures = pricing.computeTotals(fixture.order.items, fixture.order.coupon);

    for (const [key, expected] of Object.entries(fixture.invoiceExpected)) {
      assert.equal(invoiceFigures[key], expected, `invoice ${key}`);
    }
    for (const [key, expected] of Object.entries(fixture.checkoutExpected)) {
      assert.equal(checkoutFigures[key], expected, `checkout ${key}`);
    }
  });
}

test('invoice matches checkout HSN GST, capped discount, subtotal, and total for all ticket orders', () => {
  for (const fixture of orders) {
    const invoiceFigures = invoice.computeInvoiceFigures(fixture.order);
    const checkoutFigures = pricing.computeTotals(fixture.order.items, fixture.order.coupon);

    for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(invoiceFigures[key], checkoutFigures[key], `${fixture.order.id} ${key}`);
    }
    assert.deepEqual(
      invoiceFigures.rows.map(({ gstPercent, lineTax }) => ({ gstPercent, lineTax })),
      checkoutFigures.lines.map(({ gstPercent, tax }) => ({ gstPercent, lineTax: tax })),
      `${fixture.order.id} line GST`
    );
  }
});
