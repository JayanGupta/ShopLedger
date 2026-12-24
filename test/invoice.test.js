'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, name, hsn, price, qty) {
  return { id, name, sku: 'SKU-' + id, hsn, gstRate: null, price, qty };
}

const cases = [
  {
    name: 'FIXED BEHAVIOUR: #1001 invoice uses the checkout HSN slabs',
    order: {
      id: 1001,
      coupon: '',
      items: [
        item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 2),
        item(2, 'Unpolished Toor Dal 1kg', '0713', 165, 2)
      ]
    },
    invoiceExpected: {
      subtotal: 610,
      discount: 0,
      tax: 66.9,
      cgst: 33.45,
      sgst: 33.45,
      total: 676.9,
      gstPercents: [18, 5]
    },
    checkoutExpected: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    name: 'FIXED BEHAVIOUR: #1002 SAVE10 applies before tax',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        item(1, 'Indrayani Basmati Rice 5kg', '1006', 640, 1),
        item(4, 'Cold-Pressed Sunflower Oil 1L', '1512', 190, 2)
      ]
    },
    invoiceExpected: {
      subtotal: 1020,
      discount: 102,
      tax: 45.9,
      cgst: 22.95,
      sgst: 22.95,
      total: 963.9,
      gstPercents: [5, 5]
    },
    checkoutExpected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: 'FIXED BEHAVIOUR: #1004 SAVE10 respects the max discount cap',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [item(5, 'Cold-Pressed Groundnut Oil 5L', '1508', 1120, 2)]
    },
    invoiceExpected: {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      gstPercents: [5]
    },
    checkoutExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 all-18% no-coupon invoice figures match checkout',
    order: {
      id: 1008,
      coupon: '',
      items: [
        item(8, 'Assam CTC Masala Chai 250g', '0902', 140, 1),
        item(12, 'Kokum Sherbet Concentrate 750ml', '2106', 180, 2)
      ]
    },
    invoiceExpected: {
      subtotal: 500,
      discount: 0,
      tax: 90,
      cgst: 45,
      sgst: 45,
      total: 590,
      gstPercents: [18, 18]
    },
    checkoutExpected: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.equal(invoiceFigures.subtotal, scenario.invoiceExpected.subtotal);
    assert.equal(invoiceFigures.discount, scenario.invoiceExpected.discount);
    assert.equal(invoiceFigures.tax, scenario.invoiceExpected.tax);
    assert.equal(invoiceFigures.cgst, scenario.invoiceExpected.cgst);
    assert.equal(invoiceFigures.sgst, scenario.invoiceExpected.sgst);
    assert.equal(invoiceFigures.total, scenario.invoiceExpected.total);
    assert.deepEqual(invoiceFigures.rows.map((row) => row.gstPercent), scenario.invoiceExpected.gstPercents);
    assert.deepEqual(
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        total: checkoutFigures.total
      },
      scenario.checkoutExpected
    );
  });
}

test('Correct behaviour: invoice figures and line GST match checkout for all ticket orders', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        total: invoiceFigures.total
      },
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        total: checkoutFigures.total
      },
      scenario.name
    );
    assert.deepEqual(invoiceFigures.rows.map((row) => row.gstPercent), checkoutFigures.lines.map((line) => line.gstPercent), scenario.name);
    assert.deepEqual(invoiceFigures.rows.map((row) => row.lineTax), checkoutFigures.lines.map((line) => line.tax), scenario.name);
  }
});
