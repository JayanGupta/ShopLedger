'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'FIXED BEHAVIOUR: order #1001 invoice matches mixed HSN slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', price: 1000, qty: 1, hsn: '1006', gstRate: null },
        { name: 'Ghee', price: 500, qty: 1, hsn: '0405', gstRate: null }
      ]
    },
    expectedInvoice: { subtotal: 1500, discount: 0, tax: 110, cgst: 55, sgst: 55, total: 1610, gstPercent: [5, 12] },
    expectedCheckout: { subtotal: 1500, discount: 0, tax: 110, total: 1610 }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1002 applies SAVE10 before slab GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', price: 600, qty: 1, hsn: '1006', gstRate: null },
        { name: 'Spice', price: 400, qty: 1, hsn: '0904', gstRate: null }
      ]
    },
    expectedInvoice: { subtotal: 1000, discount: 100, tax: 70.2, cgst: 35.1, sgst: 35.1, total: 970.2, gstPercent: [5, 12] },
    expectedCheckout: { subtotal: 1000, discount: 100, tax: 70.2, total: 970.2 }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1004 applies the SAVE10 cap before GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Tea', price: 2240, qty: 1, hsn: '0902', gstRate: null }
      ]
    },
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2, gstPercent: [18] },
    expectedCheckout: { subtotal: 2240, discount: 150, tax: 376.2, total: 2466.2 }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1008 invoice and checkout agree for an 18% no-coupon item',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', price: 1000, qty: 1, hsn: '0902', gstRate: null }
      ]
    },
    expectedInvoice: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180, gstPercent: [18] },
    expectedCheckout: { subtotal: 1000, discount: 0, tax: 180, total: 1180 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total,
        gstPercent: invoiceFigures.rows.map((row) => row.gstPercent)
      },
      scenario.expectedInvoice
    );
    assert.deepEqual(
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        total: checkoutFigures.total
      },
      scenario.expectedCheckout
    );
  });
}

test('FIXED BEHAVIOUR: invoice totals and per-line GST match checkout for all ticket cases', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total,
        gstPercent: invoiceFigures.rows.map((row) => row.gstPercent),
        lineTax: invoiceFigures.rows.map((row) => row.lineTax)
      },
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        cgst: checkoutFigures.cgst,
        sgst: checkoutFigures.sgst,
        total: checkoutFigures.total,
        gstPercent: checkoutFigures.lines.map((line) => line.gstPercent),
        lineTax: checkoutFigures.lines.map((line) => line.tax)
      },
      scenario.name
    );
  }
});


