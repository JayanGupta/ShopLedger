'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
function item(name, price, qty, hsn) {
  return {
    name,
    price,
    qty,
    hsn,
    gstRate: null
  };
}

const cases = [
  {
    name: 'order #1001 modeled with 5% and 12% items, no coupon',
    coupon: '',
    items: [
      item('Indrayani Basmati Rice 5kg', 640, 1, '1006'),
      item('A2 Gir Cow Ghee 500ml', 450, 1, '0405')
    ],
    invoiceExpected: { subtotal: 1090, discount: 0, tax: 86, total: 1176, rates: [5, 12] },
    checkoutExpected: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    name: 'order #1002 SAVE10',
    coupon: 'SAVE10',
    items: [
      item('Indrayani Basmati Rice 5kg', 640, 1, '1006'),
      item('Cold-Pressed Sunflower Oil 1L', 190, 2, '1512')
    ],
    invoiceExpected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9, rates: [5, 5] },
    checkoutExpected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: 'order #1004 SAVE10 capped at ₹150 on ₹2,240',
    coupon: 'SAVE10',
    items: [
      item('Cold-Pressed Groundnut Oil 5L', 1120, 2, '1508')
    ],
    invoiceExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5, rates: [5] },
    checkoutExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'order #1008 all 18% items, no coupon',
    coupon: '',
    items: [
      item('Assam CTC Masala Chai 250g', 140, 1, '0902'),
      item('Kokum Sherbet Concentrate 750ml', 180, 2, '2106')
    ],
    invoiceExpected: { subtotal: 500, discount: 0, tax: 90, total: 590, rates: [18, 18] },
    checkoutExpected: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of cases) {
  test(`CURRENT BEHAVIOUR: ${scenario.name}`, () => {
    const order = { items: scenario.items, coupon: scenario.coupon };
    const invoiceResult = invoice.computeInvoiceFigures(order);
    const checkoutResult = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceResult.subtotal,
        discount: invoiceResult.discount,
        tax: invoiceResult.tax,
        total: invoiceResult.total,
        rates: invoiceResult.rows.map(row => row.gstPercent)
      },
      scenario.invoiceExpected
    );
    assert.deepEqual(
      {
        subtotal: checkoutResult.subtotal,
        discount: checkoutResult.discount,
        tax: checkoutResult.tax,
        total: checkoutResult.total
      },
      scenario.checkoutExpected
    );
  });
}


test('INVOICE MATCHES CHECKOUT: GST slabs and capped discounts are applied before tax', () => {
  for (const scenario of cases) {
    const invoiceResult = invoice.computeInvoiceFigures({
      items: scenario.items,
      coupon: scenario.coupon
    });
    const checkoutResult = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceResult.subtotal,
        discount: invoiceResult.discount,
        tax: invoiceResult.tax,
        total: invoiceResult.total,
        lineTaxes: invoiceResult.rows.map(row => row.lineTax)
      },
      {
        subtotal: checkoutResult.subtotal,
        discount: checkoutResult.discount,
        tax: checkoutResult.tax,
        total: checkoutResult.total,
        lineTaxes: checkoutResult.lines.map(line => line.tax)
      },
      scenario.name
    );
  }
});


