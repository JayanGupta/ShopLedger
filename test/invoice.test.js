'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(id, name, price, qty, hsn, gstRate) {
  return { id, name, sku: 'SKU-' + id, price, qty, hsn, gstRate };
}

const cases = [
  {
    name: 'FIXED BEHAVIOUR: order #1001 invoice totals mixed 5% and 12% GST lines without a coupon',
    order: { id: 1001, coupon: '', items: [line(1, 'Rice', 640, 1, '1006', 5), line(2, 'Ghee', 340, 1, '0405', 12)] },
    expected: { subtotal: 980, discount: 0, tax: 72.8, cgst: 36.4, sgst: 36.4, total: 1052.8, gstPercent: [5, 12] }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1002 invoice uses SAVE10 discount before tax',
    order: { id: 1002, coupon: 'SAVE10', items: [line(3, 'Tea', 1000, 1, '0902', 18)] },
    expected: { subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062, gstPercent: [18] }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1004 invoice applies SAVE10 cap before tax',
    order: { id: 1004, coupon: 'SAVE10', items: [line(1, 'Rice', 640, 1, '1006', 5), line(4, 'Spices', 1600, 1, '0904', 12)] },
    expected: { subtotal: 2240, discount: 150, tax: 209, cgst: 104.5, sgst: 104.5, total: 2299, gstPercent: [5, 12] }
  },
  {
    name: 'FIXED BEHAVIOUR: order #1008 invoice totals an 18% line without a coupon',
    order: { id: 1008, coupon: '', items: [line(8, 'Coffee', 500, 2, '0901', 18)] },
    expected: { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180, gstPercent: [18] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map(key => [key, invoiceFigures[key]])),
      Object.fromEntries(['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total'].map(key => [key, scenario.expected[key]]))
    );
    assert.deepEqual(invoiceFigures.rows.map(row => row.gstPercent), scenario.expected.gstPercent);
    assert.equal(checkoutFigures.subtotal, scenario.expected.subtotal);
    assert.equal(checkoutFigures.discount, scenario.expected.discount);
  });
}

test('FIXED BEHAVIOUR: invoice figures and line GST match checkout totals', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(invoiceFigures[key], checkoutFigures[key], scenario.order.id + ' ' + key);
    }
    assert.deepEqual(invoiceFigures.rows.map(row => row.gstPercent), checkoutFigures.lines.map(line => line.gstPercent));
    assert.deepEqual(invoiceFigures.rows.map(row => row.lineTax), checkoutFigures.lines.map(line => line.tax));
  }
});
