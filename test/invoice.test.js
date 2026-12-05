'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, price, qty, hsn) {
  return { name, price, qty, hsn, gstRate: undefined };
}

const cases = [
  {
    name: 'order #1001 with 5% and 12% HSN items',
    order: { id: 1001, coupon: '', items: [line('Rice', 640, 1, '1006'), line('Ghee', 450, 1, '0405')] },
  },
  {
    name: 'order #1002 with SAVE10',
    order: { id: 1002, coupon: 'SAVE10', items: [line('Rice', 600, 1, '1006')] },
  },
  {
    name: 'order #1004 with SAVE10 capped at ₹150 on ₹2,240',
    order: { id: 1004, coupon: 'SAVE10', items: [line('Rice', 2000, 1, '1006'), line('Ghee', 240, 1, '0405')] },
  },
  {
    name: 'order #1008 with only 18% HSN items and no coupon',
    order: { id: 1008, coupon: '', items: [line('Tea', 500, 1, '0902')] },
  }
];

for (const sample of cases) {
  test(`invoice matches checkout for ${sample.name}`, () => {
    const actual = invoice.computeInvoiceFigures(sample.order);
    const checkout = pricing.computeTotals(sample.order.items, sample.order.coupon);
    assert.deepEqual(
      {
        subtotal: actual.subtotal,
        discount: actual.discount,
        tax: actual.tax,
        cgst: actual.cgst,
        sgst: actual.sgst,
        total: actual.total,
        rows: actual.rows.map(row => ({ gstPercent: row.gstPercent, line: row.line, lineTax: row.lineTax }))
      },
      {
        subtotal: checkout.subtotal,
        discount: checkout.discount,
        tax: checkout.tax,
        cgst: checkout.cgst,
        sgst: checkout.sgst,
        total: checkout.total,
        rows: checkout.lines.map(row => ({ gstPercent: row.gstPercent, line: row.gross, lineTax: row.tax }))
      }
    );
  });
}
