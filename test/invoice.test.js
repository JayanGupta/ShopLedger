'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const orders = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { name: 'Ghee', sku: 'DAI-001', hsn: '0405', price: 100, qty: 1, gstRate: 12 }
    ],
    expectedInvoice: {
      subtotal: 740, discount: 0, tax: 44, cgst: 22, sgst: 22, total: 784,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
        { name: 'Ghee', sku: 'DAI-001', hsn: '0405', qty: 1, price: 100, gstPercent: 12, line: 100, lineTax: 12 }
      ]
    }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 1000, qty: 1, gstRate: 18 }
    ],
    expectedInvoice: {
      subtotal: 1000, discount: 100, tax: 162, cgst: 81, sgst: 81, total: 1062,
      rows: [
        { name: 'Tea', sku: 'BEV-001', hsn: '0902', qty: 1, price: 1000, gstPercent: 18, line: 1000, lineTax: 162 }
      ]
    }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 1, gstRate: 5 },
      { name: 'Ghee', sku: 'DAI-001', hsn: '0405', price: 1120, qty: 1, gstRate: 12 }
    ],
    expectedInvoice: {
      subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65,
      rows: [
        { name: 'Oil', sku: 'OIL-002', hsn: '1508', qty: 1, price: 1120, gstPercent: 5, line: 1120, lineTax: 52.25 },
        { name: 'Ghee', sku: 'DAI-001', hsn: '0405', qty: 1, price: 1120, gstPercent: 12, line: 1120, lineTax: 125.4 }
      ]
    }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Coffee', sku: 'BEV-002', hsn: '0901', price: 500, qty: 1, gstRate: 18 }
    ],
    expectedInvoice: {
      subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
      rows: [
        { name: 'Coffee', sku: 'BEV-002', hsn: '0901', qty: 1, price: 500, gstPercent: 18, line: 500, lineTax: 90 }
      ]
    }
  }
];

for (const order of orders) {
  test(`CURRENT BEHAVIOUR: invoice calculation for order #${order.id}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(invoiceFigures, order.expectedInvoice);
    assert.equal(typeof checkoutFigures.total, 'number');
    assert.equal(typeof checkoutFigures.tax, 'number');
  });
}


for (const order of orders) {
  test(`invoice matches checkout totals and line GST for order #${order.id}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(order);
    const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual(
      {
        subtotal: invoiceFigures.subtotal,
        discount: invoiceFigures.discount,
        tax: invoiceFigures.tax,
        cgst: invoiceFigures.cgst,
        sgst: invoiceFigures.sgst,
        total: invoiceFigures.total
      },
      {
        subtotal: checkoutFigures.subtotal,
        discount: checkoutFigures.discount,
        tax: checkoutFigures.tax,
        cgst: checkoutFigures.cgst,
        sgst: checkoutFigures.sgst,
        total: checkoutFigures.total
      }
    );
    assert.deepEqual(
      invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkoutFigures.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax }))
    );
  });
}

