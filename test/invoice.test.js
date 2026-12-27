'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(id, name, price, hsn) {
  return { id, sku: 'TEST-' + id, name, price, qty: 1, hsn, gstRate: undefined };
}

const cases = [
  {
    label: '#1001 mixed 5% and 12% items, no coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        item(1, 'Rice', 640, '1006'),
        item(2, 'Ghee', 100, '0405')
      ]
    },
    invoice: {
      subtotal: 740,
      discount: 0,
      tax: 44,
      cgst: 22,
      sgst: 22,
      total: 784,
      rows: [
        { name: 'Rice', sku: 'TEST-1', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
        { name: 'Ghee', sku: 'TEST-2', hsn: '0405', qty: 1, price: 100, gstPercent: 12, line: 100, lineTax: 12 }
      ]
    },
    checkout: { subtotal: 740, discount: 0, tax: 44, total: 784 }
  },
  {
    label: '#1002 SAVE10',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [item(3, 'Rice', 1000, '1006')]
    },
    invoice: {
      subtotal: 1000,
      discount: 100,
      tax: 45,
      cgst: 22.5,
      sgst: 22.5,
      total: 945,
      rows: [
        { name: 'Rice', sku: 'TEST-3', hsn: '1006', qty: 1, price: 1000, gstPercent: 5, line: 1000, lineTax: 45 }
      ]
    },
    checkout: { subtotal: 1000, discount: 100, tax: 45, total: 945 }
  },
  {
    label: '#1004 SAVE10 on INR 2,240 (INR 150 coupon cap)',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [item(4, 'Rice', 2240, '1006')]
    },
    invoice: {
      subtotal: 2240,
      discount: 150,
      tax: 104.5,
      cgst: 52.25,
      sgst: 52.25,
      total: 2194.5,
      rows: [
        { name: 'Rice', sku: 'TEST-4', hsn: '1006', qty: 1, price: 2240, gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    label: '#1008 all 18% items, no coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [item(5, 'Tea', 1000, '0902')]
    },
    invoice: {
      subtotal: 1000,
      discount: 0,
      tax: 180,
      cgst: 90,
      sgst: 90,
      total: 1180,
      rows: [
        { name: 'Tea', sku: 'TEST-5', hsn: '0902', qty: 1, price: 1000, gstPercent: 18, line: 1000, lineTax: 180 }
      ]
    },
    checkout: { subtotal: 1000, discount: 0, tax: 180, total: 1180 }
  }
];

for (const scenario of cases) {
  test('CURRENT BEHAVIOUR: after fix - ' + scenario.label, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(invoiceFigures, scenario.invoice);
    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total
    }, scenario.checkout);
  });
}

test('INVOICE FIX: invoice matches checkout HSN GST and capped coupon totals', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      lines: invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, tax: row.lineTax }))
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      lines: checkoutFigures.lines.map((line) => ({ gstPercent: line.gstPercent, tax: line.tax }))
    }, 'invoice figures should match checkout for order ' + scenario.order.id);
  }
});
