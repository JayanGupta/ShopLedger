'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, price, qty, hsn) {
  return { name, sku: name, price, qty, hsn, gstRate: null };
}

const cases = [
  {
    id: 1001,
    coupon: '',
    items: [line('Rice', 100, 2, '1006'), line('Ghee', 200, 1, '0405')],
    invoice: { subtotal: 400, discount: 0, tax: 34, cgst: 17, sgst: 17, total: 434, rates: [5, 12], lineTaxes: [10, 24] },
    checkout: { subtotal: 400, discount: 0, tax: 34, cgst: 17, sgst: 17, total: 434 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [line('Tea', 1000, 1, '0902')],
    invoice: { subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062, rates: [18], lineTaxes: [162] },
    checkout: { subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [line('Oil', 1120, 1, '1508'), line('Ghee', 640, 1, '0405'), line('Tea', 480, 1, '0902')],
    invoice: { subtotal: 2240, discount: 150, tax: 204.52, cgst: 102.26, sgst: 102.26, total: 2294.52, rates: [5, 12, 18], lineTaxes: [52.25, 71.66, 80.61] },
    checkout: { subtotal: 2240, discount: 150, tax: 204.52, cgst: 102.26, sgst: 102.26, total: 2294.52 }
  },
  {
    id: 1008,
    coupon: '',
    items: [line('Tea', 250, 1, '0902')],
    invoice: { subtotal: 250, discount: 0, tax: 45, cgst: 22.5, sgst: 22.5, total: 295, rates: [18], lineTaxes: [45] },
    checkout: { subtotal: 250, discount: 0, tax: 45, cgst: 22.5, sgst: 22.5, total: 295 }
  }
];

for (const example of cases) {
  test(`CURRENT BEHAVIOUR: invoice calculation for order #${example.id}`, () => {
    const order = { id: example.id, coupon: example.coupon, items: example.items };
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(example.items, example.coupon);

    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total,
      rates: actual.rows.map(row => row.gstPercent),
      lineTaxes: actual.rows.map(row => row.lineTax)
    }, example.invoice);
    assert.deepEqual({
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    }, example.checkout);
  });
}

test('FIX: invoice matches checkout GST slabs, discount, and totals', () => {
  for (const example of cases) {
    const actual = invoice.computeInvoiceFigures({
      id: example.id,
      coupon: example.coupon,
      items: example.items
    });
    const checkout = pricing.computeTotals(example.items, example.coupon);

    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total
    }, {
      subtotal: checkout.subtotal,
      discount: checkout.discount,
      tax: checkout.tax,
      cgst: checkout.cgst,
      sgst: checkout.sgst,
      total: checkout.total
    }, `order #${example.id} invoice totals should equal checkout`);
    assert.deepEqual(actual.rows.map(row => ({
      gstPercent: row.gstPercent,
      lineTax: row.lineTax
    })), checkout.lines.map(row => ({
      gstPercent: row.gstPercent,
      lineTax: row.tax
    })), `order #${example.id} invoice lines should use checkout GST`);
  }
});
