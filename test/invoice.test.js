'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: order #1001 uses mixed 5% and 12% HSN slabs without a coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: undefined },
        { name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1, gstRate: undefined }
      ]
    },
    invoiceExpected: {
      subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 32 },
        { name: 'Ghee', sku: 'DRY-001', hsn: '0405', qty: 1, price: 450, gstPercent: 12, line: 450, lineTax: 54 }
      ]
    },
    pricingExpected: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1002 applies SAVE10 before GST',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: undefined },
        { name: 'Toor Dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 1, gstRate: undefined }
      ]
    },
    invoiceExpected: {
      subtotal: 805, discount: 80.5, tax: 36.23, cgst: 18.12, sgst: 18.11, total: 760.73,
      rows: [
        { name: 'Rice', sku: 'GRN-001', hsn: '1006', qty: 1, price: 640, gstPercent: 5, line: 640, lineTax: 28.8 },
        { name: 'Toor Dal', sku: 'GRN-002', hsn: '0713', qty: 1, price: 165, gstPercent: 5, line: 165, lineTax: 7.43 }
      ]
    },
    pricingExpected: { subtotal: 805, discount: 80.5, tax: 36.23, total: 760.73 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1004 applies SAVE10 ₹150 cap before GST on ₹2,240',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: undefined }
      ]
    },
    invoiceExpected: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [
        { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', qty: 2, price: 1120, gstPercent: 5, line: 2240, lineTax: 104.5 }
      ]
    },
    pricingExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    name: 'CURRENT BEHAVIOUR: order #1008 keeps all-18% HSN items without a coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', sku: 'TEA-001', hsn: '0902', price: 100, qty: 1, gstRate: undefined },
        { name: 'Coffee', sku: 'COF-001', hsn: '0901', price: 200, qty: 1, gstRate: undefined }
      ]
    },
    invoiceExpected: {
      subtotal: 300, discount: 0, tax: 54, cgst: 27, sgst: 27, total: 354,
      rows: [
        { name: 'Tea', sku: 'TEA-001', hsn: '0902', qty: 1, price: 100, gstPercent: 18, line: 100, lineTax: 18 },
        { name: 'Coffee', sku: 'COF-001', hsn: '0901', qty: 1, price: 200, gstPercent: 18, line: 200, lineTax: 36 }
      ]
    },
    pricingExpected: { subtotal: 300, discount: 0, tax: 54, total: 354 }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.deepEqual(invoiceFigures, scenario.invoiceExpected);
    assert.equal(checkoutFigures.subtotal, scenario.pricingExpected.subtotal);
    assert.equal(checkoutFigures.discount, scenario.pricingExpected.discount);
    assert.equal(checkoutFigures.tax, scenario.pricingExpected.tax);
    assert.equal(checkoutFigures.total, scenario.pricingExpected.total);
  });
}


test('INVOICE MATCHES CHECKOUT: HSN slabs and capped coupon are applied before GST', () => {
  for (const scenario of cases) {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario.order);
    const checkoutFigures = pricing.computeTotals(scenario.order.items, scenario.order.coupon);

    assert.equal(invoiceFigures.subtotal, checkoutFigures.subtotal, scenario.name + ' subtotal');
    assert.equal(invoiceFigures.discount, checkoutFigures.discount, scenario.name + ' discount');
    assert.equal(invoiceFigures.tax, checkoutFigures.tax, scenario.name + ' GST');
    assert.equal(invoiceFigures.cgst, checkoutFigures.cgst, scenario.name + ' CGST');
    assert.equal(invoiceFigures.sgst, checkoutFigures.sgst, scenario.name + ' SGST');
    assert.equal(invoiceFigures.total, checkoutFigures.total, scenario.name + ' total');
    assert.deepEqual(
      invoiceFigures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkoutFigures.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax })),
      scenario.name + ' line GST'
    );
  }
});
