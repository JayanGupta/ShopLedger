'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved order lines from checkout have HSN, but no gstRate field. Keep the
// undefined property explicit: invoice.js falls back to its default rate.
function line(name, price, qty, hsn) {
  return { name, sku: name.toUpperCase(), price, qty, hsn, gstRate: undefined };
}

const cases = [
  {
    id: 1001,
    coupon: '',
    items: [line('Rice', 640, 1, '1006'), line('Ghee', 450, 1, '0405')],
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 },
    currentInvoice: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rates: [5, 12] }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [line('Rice', 640, 1, '1006'), line('Ghee', 450, 1, '0405')],
    checkout: { subtotal: 1090, discount: 109, tax: 77.4, total: 1058.4 },
    currentInvoice: { subtotal: 1090, discount: 109, tax: 77.4, cgst: 38.7, sgst: 38.7, total: 1058.4, rates: [5, 12] }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [line('Rice', 640, 2, '1006'), line('Dal', 165, 4, '0713'), line('Unmapped item', 300, 1, '9999')],
    checkout: { subtotal: 2240, discount: 150, tax: 140.88, total: 2230.88 },
    currentInvoice: { subtotal: 2240, discount: 150, tax: 140.88, cgst: 70.44, sgst: 70.44, total: 2230.88, rates: [5, 5, 18] }
  },
  {
    id: 1008,
    coupon: '',
    items: [line('Tea', 140, 1, '0902'), line('Coffee', 180, 1, '0901')],
    checkout: { subtotal: 320, discount: 0, tax: 57.6, total: 377.6 },
    currentInvoice: { subtotal: 320, discount: 0, tax: 57.6, cgst: 28.8, sgst: 28.8, total: 377.6, rates: [18, 18] }
  }
];

for (const sample of cases) {
  test(`CURRENT BEHAVIOUR: invoice figures for order #${sample.id}`, () => {
    const checkedOut = pricing.computeTotals(sample.items, sample.coupon);
    const printed = invoice.computeInvoiceFigures({ id: sample.id, items: sample.items, coupon: sample.coupon });

    assert.deepEqual(
      { subtotal: checkedOut.subtotal, discount: checkedOut.discount, tax: checkedOut.tax, total: checkedOut.total },
      sample.checkout,
      'checkout pricing baseline'
    );
    assert.deepEqual(
      {
        subtotal: printed.subtotal,
        discount: printed.discount,
        tax: printed.tax,
        cgst: printed.cgst,
        sgst: printed.sgst,
        total: printed.total,
        rates: printed.rows.map((row) => row.gstPercent)
      },
      sample.currentInvoice,
      'current printable invoice result'
    );
  });
}


for (const sample of cases) {
  test(`FIXED BEHAVIOUR: invoice matches checkout for order #${sample.id}`, () => {
    const checkedOut = pricing.computeTotals(sample.items, sample.coupon);
    const printed = invoice.computeInvoiceFigures({ id: sample.id, items: sample.items, coupon: sample.coupon });

    assert.deepEqual(
      {
        subtotal: printed.subtotal,
        discount: printed.discount,
        tax: printed.tax,
        cgst: printed.cgst,
        sgst: printed.sgst,
        total: printed.total,
        rates: printed.rows.map((row) => row.gstPercent),
        lineTaxes: printed.rows.map((row) => row.lineTax)
      },
      {
        subtotal: checkedOut.subtotal,
        discount: checkedOut.discount,
        tax: checkedOut.tax,
        cgst: checkedOut.cgst,
        sgst: checkedOut.sgst,
        total: checkedOut.total,
        rates: checkedOut.lines.map((row) => row.gstPercent),
        lineTaxes: checkedOut.lines.map((row) => row.tax)
      },
      'printable invoice must use checkout GST slabs and post-discount tax values'
    );
  });
}

