'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Existing order lines carry HSN, but not a stored gstRate. Keep the field in
// these fixtures so the invoice's current missing-rate fallback is exercised.
function line(name, price, qty, hsn) {
  return { name, sku: name, price, qty, hsn, gstRate: undefined };
}

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: order #1001 invoice uses mixed 5% and 12% HSN slabs',
    order: { id: 1001, coupon: '', items: [line('Rice', 640, 1, '1006'), line('Ghee', 450, 1, '0405')] },
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 },
    expected: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      rows: [
        { name: 'Rice', sku: 'Rice', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
        { name: 'Ghee', sku: 'Ghee', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
      ]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1002 invoice applies SAVE10 to pre-tax subtotal',
    order: { id: 1002, coupon: 'SAVE10', items: [line('Rice', 640, 1, '1006'), line('Ghee', 450, 1, '0405')] },
    checkout: { subtotal: 1090, discount: 109, tax: 77.4, total: 1058.4 },
    expected: {
      subtotal: 1090, discount: 109, tax: 77.4, cgst: 38.7, sgst: 38.7, total: 1058.4,
      rows: [
        { name: 'Rice', sku: 'Rice', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
        { name: 'Ghee', sku: 'Ghee', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 48.6 }
      ]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1004 SAVE10 on ₹2,240 applies ₹150 cap before GST',
    order: { id: 1004, coupon: 'SAVE10', items: [line('Bulk Rice', 2240, 1, '1006')] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    expected: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [{ name: 'Bulk Rice', sku: 'Bulk Rice', hsn: '1006', qty: 1, price: 2240, gstPercent: 5, line: 2240, lineTax: 104.5 }]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1008 all 18% with no coupon matches checkout',
    order: { id: 1008, coupon: '', items: [line('Tea', 1000, 1, '0902')] },
    checkout: { subtotal: 1000, discount: 0, tax: 180, total: 1180 },
    expected: {
      subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180,
      rows: [{ name: 'Tea', sku: 'Tea', hsn: '0902', qty: 1, price: 1000, gstPercent: 18, line: 1000, lineTax: 180 }]
    }
  }
];

test('FIX EXPECTATION: invoice figures match checkout subtotal, discount, GST, total, and HSN lines', () => {
  for (const scenario of cases) {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const actualInvoice = invoice.computeInvoiceFigures(scenario.order);

    assert.deepEqual({
      subtotal: actualInvoice.subtotal,
      discount: actualInvoice.discount,
      tax: actualInvoice.tax,
      total: actualInvoice.total,
      rows: actualInvoice.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax }))
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total,
      rows: checkout.lines.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.tax }))
    }, `invoice must match checkout for order #${scenario.order.id}`);
  }
});

for (const scenario of cases) {
  test(scenario.name, () => {
    const checkout = pricing.computeTotals(scenario.order.items, scenario.order.coupon);
    const actualInvoice = invoice.computeInvoiceFigures(scenario.order);

    assert.deepEqual({
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      total: checkout.total
    }, scenario.checkout);
    assert.deepEqual(actualInvoice, scenario.expected);
  });
}
