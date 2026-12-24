'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, price, qty, hsn, gstRate) {
  return { name, sku: name.toUpperCase(), price, qty, hsn, gstRate };
}

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: order #1001 mixed 5% and 12% slabs without a coupon',
    order: { id: 1001, coupon: '', items: [line('Rice', 640, 1, '1006', 5), line('Ghee', 450, 1, '0405', 12)] },
    invoice: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176 },
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1002 SAVE10 is applied before tax and totals match checkout',
    order: { id: 1002, coupon: 'SAVE10', items: [line('Tea', 600, 1, '0902', 18)] },
    invoice: { subtotal: 600, discount: 60, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2 },
    checkout: { subtotal: 600, discount: 60, tax: 97.2, total: 637.2 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1004 SAVE10 applies its ₹150 cap before tax',
    order: { id: 1004, coupon: 'SAVE10', items: [line('Rice', 640, 1, '1006', 5), line('Ghee', 1600, 1, '0405', 12)] },
    invoice: { subtotal: 2240, discount: 150, tax: 209, cgst: 104.5, sgst: 104.5, total: 2299 },
    checkout: { subtotal: 2240, discount: 150, tax: 209, total: 2299 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1008 all 18% slabs without a coupon',
    order: { id: 1008, coupon: '', items: [line('Tea', 600, 1, '0902', 18), line('Syrup', 400, 1, '2106', 18)] },
    invoice: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180 },
    checkout: { subtotal: 1000, discount: 0, tax: 180, total: 1180 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map((key) => [key, invoiceFigures[key]])),
      scenario.invoice
    );
    assert.deepEqual(
      Object.fromEntries(['subtotal', 'discount', 'tax', 'total'].map((key) => [key, checkoutFigures[key]])),
      scenario.checkout
    );
  });
}

test('Invoice uses the checkout totals, HSN slabs, and capped pre-tax coupon discount', () => {
  const order = cases[2].order;
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);
  const invoiceFigures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(
    Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map((key) => [key, invoiceFigures[key]])),
    {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total
    }
  );
  assert.deepEqual(
    invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
    checkoutFigures.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax }))
  );
});

