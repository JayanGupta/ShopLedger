'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// These mirror saved order lines: routes/orders.js stores HSN but does not save gstRate.
function line(id, name, hsn, price, qty) {
  return { id, name, hsn, price, qty, gstRate: undefined };
}

const cases = [
  {
    name: 'INVOICE FIX: order #1001 uses mixed HSN slabs from checkout',
    order: {
      id: 1001,
      coupon: '',
      items: [
        line(8, 'Assam CTC Masala Chai 250g', '0902', 140, 2),
        line(2, 'Unpolished Toor Dal 1kg', '0713', 165, 2)
      ]
    },
    invoiceExpected: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, rates: [18, 5] },
    checkoutExpected: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    name: 'INVOICE FIX: order #1002 applies SAVE10 to subtotal before HSN GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        line(1, 'Indrayani Basmati Rice 5kg', '1006', 640, 1),
        line(4, 'Cold-Pressed Sunflower Oil 1L', '1512', 190, 2)
      ]
    },
    invoiceExpected: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5] },
    checkoutExpected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    name: 'INVOICE FIX: order #1004 applies the SAVE10 cap before GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [line(5, 'Cold-Pressed Groundnut Oil 5L', '1508', 1120, 2)]
    },
    invoiceExpected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] },
    checkoutExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1008 all-18% no-coupon invoice matches checkout',
    order: {
      id: 1008,
      coupon: '',
      items: [
        line(8, 'Assam CTC Masala Chai 250g', '0902', 140, 1),
        line(12, 'Kokum Sherbet Concentrate 750ml', '2106', 180, 2)
      ]
    },
    invoiceExpected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18, 18] },
    checkoutExpected: { subtotal: 500, discount: 0, tax: 90, total: 590 }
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
        rates: invoiceFigures.rows.map((row) => row.gstPercent)
      },
      scenario.invoiceExpected
    );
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

test('FIXED BEHAVIOUR: invoice GST and totals match checkout for all four orders', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal, `order #${scenario.order.id} subtotal`);
    assert.equal(invoiceFigures.discount, checkoutFigures.discount, `order #${scenario.order.id} discount`);
    assert.equal(invoiceFigures.tax, checkoutFigures.tax, `order #${scenario.order.id} GST`);
    assert.equal(invoiceFigures.cgst, checkoutFigures.cgst, `order #${scenario.order.id} CGST`);
    assert.equal(invoiceFigures.sgst, checkoutFigures.sgst, `order #${scenario.order.id} SGST`);
    assert.equal(invoiceFigures.total, checkoutFigures.total, `order #${scenario.order.id} total`);
    assert.deepEqual(
      invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkoutFigures.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax })),
      `order #${scenario.order.id} per-line GST`
    );
  }
});
