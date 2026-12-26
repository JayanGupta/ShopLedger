'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: order #1001 mixed 5% and 12% slabs without coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: 5, price: 1000, qty: 1 },
        { id: 2, name: 'Ghee', sku: 'DRY-001', hsn: '0405', gstRate: 12, price: 500, qty: 1 }
      ]
    },
    expectedInvoice: { subtotal: 1500, discount: 0, tax: 110, cgst: 55, sgst: 55, total: 1610, rowGst: [5, 12], rowTax: [50, 60] },
    expectedCheckout: { subtotal: 1500, discount: 0, taxable: 1500, tax: 110, cgst: 55, sgst: 55, total: 1610 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1002 SAVE10 is applied to subtotal before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: 5, price: 400, qty: 1 },
        { id: 2, name: 'Ghee', sku: 'DRY-001', hsn: '0405', gstRate: 12, price: 200, qty: 1 }
      ]
    },
    expectedInvoice: { subtotal: 600, discount: 60, tax: 39.6, cgst: 19.8, sgst: 19.8, total: 579.6, rowGst: [5, 12], rowTax: [18, 21.6] },
    expectedCheckout: { subtotal: 600, discount: 60, taxable: 540, tax: 39.6, cgst: 19.8, sgst: 19.8, total: 579.6 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1004 SAVE10 on ₹2,240 observes the ₹150 cap before GST',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: 5, price: 1400, qty: 1 },
        { id: 2, name: 'Ghee', sku: 'DRY-001', hsn: '0405', gstRate: 12, price: 840, qty: 1 }
      ]
    },
    expectedInvoice: { subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36, rowGst: [5, 12], rowTax: [65.31, 94.05] },
    expectedCheckout: { subtotal: 2240, discount: 150, taxable: 2090, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1008 all 18% items without coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { id: 1, name: 'Tea', sku: 'BEV-001', hsn: '0902', gstRate: 18, price: 100, qty: 1 }
      ]
    },
    expectedInvoice: { subtotal: 100, discount: 0, tax: 18, cgst: 9, sgst: 9, total: 118, rowGst: [18], rowTax: [18] },
    expectedCheckout: { subtotal: 100, discount: 0, taxable: 100, tax: 18, cgst: 9, sgst: 9, total: 118 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepStrictEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rowGst: invoiceFigures.rows.map((row) => row.gstPercent),
      rowTax: invoiceFigures.rows.map((row) => row.lineTax)
    }, scenario.expectedInvoice);

    assert.deepStrictEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      taxable: checkoutFigures.taxable,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total
    }, scenario.expectedCheckout);
  });
}

test('Invoice matches checkout GST and total with HSN slabs and capped coupon', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', gstRate: null, price: 1400, qty: 1 },
      { id: 2, name: 'Ghee', sku: 'DRY-001', hsn: '0405', gstRate: null, price: 840, qty: 1 }
    ]
  };
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    rowGst: invoiceFigures.rows.map((row) => row.gstPercent),
    rowTax: invoiceFigures.rows.map((row) => row.lineTax)
  }, {
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total,
    rowGst: [5, 12],
    rowTax: checkoutFigures.lines.map((line) => line.tax)
  });
});
