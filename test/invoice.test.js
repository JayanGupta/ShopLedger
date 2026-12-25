'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, hsn, price, qty) {
  return { name, sku: name, hsn, price, qty, gstRate: undefined };
}

const cases = [
  {
    name: 'FIXED BEHAVIOUR: order #1001 invoice follows its 18% and 5% HSN slabs',
    order: { id: 1001, coupon: '', items: [item('Assam CTC Masala Chai', '0902', 140, 2), item('Toor Dal', '0713', 165, 2)] },
    checkout: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 },
    invoice: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, rates: [18, 5] }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1002 invoice applies SAVE10 before HSN tax',
    order: { id: 1002, coupon: 'SAVE10', items: [item('Indrayani Rice', '1006', 640, 1), item('Sunflower Oil', '1512', 190, 2)] },
    checkout: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 },
    invoice: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5] }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1004 invoice respects the SAVE10 ₹150 cap',
    order: { id: 1004, coupon: 'SAVE10', items: [item('Groundnut Oil', '1508', 1120, 2)] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 },
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1008 18% HSN items match checkout with no coupon',
    order: { id: 1008, coupon: '', items: [item('Assam CTC Masala Chai', '0902', 140, 1), item('Kokum Sherbet', '2106', 180, 2)] },
    checkout: { subtotal: 500, discount: 0, tax: 90, total: 590 },
    invoice: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18, 18] }
  }
];

for (const example of cases) {
  test(example.name, () => {
    const calculatedAtCheckout = pricing.computeTotals(example.order.items, example.order.coupon);
    const calculatedForInvoice = invoice.computeInvoiceFigures(example.order);

    assert.deepEqual(
      { subtotal: calculatedAtCheckout.subtotal, discount: calculatedAtCheckout.discount, tax: calculatedAtCheckout.tax, total: calculatedAtCheckout.total },
      example.checkout
    );
    assert.deepEqual(
      {
        subtotal: calculatedForInvoice.subtotal,
        discount: calculatedForInvoice.discount,
        tax: calculatedForInvoice.tax,
        cgst: calculatedForInvoice.cgst,
        sgst: calculatedForInvoice.sgst,
        total: calculatedForInvoice.total,
        rates: calculatedForInvoice.rows.map((row) => row.gstPercent)
      },
      example.invoice
    );
  });
}

for (const example of cases) {
  test('FIXED BEHAVIOUR: invoice matches checkout for order #' + example.order.id, () => {
    const calculatedAtCheckout = pricing.computeTotals(example.order.items, example.order.coupon);
    const calculatedForInvoice = invoice.computeInvoiceFigures(example.order);

    assert.equal(calculatedForInvoice.subtotal, calculatedAtCheckout.subtotal);
    assert.equal(calculatedForInvoice.discount, calculatedAtCheckout.discount);
    assert.equal(calculatedForInvoice.tax, calculatedAtCheckout.tax);
    assert.equal(calculatedForInvoice.cgst, calculatedAtCheckout.cgst);
    assert.equal(calculatedForInvoice.sgst, calculatedAtCheckout.sgst);
    assert.equal(calculatedForInvoice.total, calculatedAtCheckout.total);
    assert.deepEqual(calculatedForInvoice.rows.map((row) => row.gstPercent), calculatedAtCheckout.lines.map((line) => line.gstPercent));
  });
}
