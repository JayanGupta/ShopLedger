const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const orders = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'RICE', price: 90, qty: 1, hsn: '1006' },
      { name: 'Ghee', sku: 'GHEE', price: 520, qty: 1, hsn: '0405' }
    ],
    invoiceExpected: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, rates: [5, 12] },
    checkoutExpected: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'RICE', price: 600, qty: 1, hsn: '1006' },
      { name: 'Edible Oil', sku: 'OIL', price: 420, qty: 1, hsn: '1512' }
    ],
    invoiceExpected: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, rates: [5, 5] },
    checkoutExpected: { subtotal: 1020, discount: 102, tax: 45.9, total: 963.9 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'RICE', price: 2240, qty: 1, hsn: '1006' }
    ],
    invoiceExpected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] },
    checkoutExpected: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1007,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'RICE', price: 90, qty: 1, hsn: '1006' },
      { name: 'Ghee', sku: 'GHEE', price: 520, qty: 1, hsn: '0405' }
    ],
    invoiceExpected: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, rates: [5, 12] },
    checkoutExpected: { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'TEA', price: 500, qty: 1, hsn: '0902' }
    ],
    invoiceExpected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, rates: [18] },
    checkoutExpected: { subtotal: 500, discount: 0, tax: 90, total: 590 }
  }
];

for (const scenario of orders) {
  test(`CURRENT BEHAVIOUR: invoice figures for order #${scenario.id}`, () => {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario);
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rates: invoiceFigures.rows.map((row) => row.gstPercent)
    }, scenario.invoiceExpected);
    assert.deepEqual({
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      total: checkoutFigures.total
    }, scenario.checkoutExpected);
  });
}

test('INVOICE FIX: match checkout GST slabs and capped pre-tax coupon totals', () => {
  for (const scenario of orders) {
    const invoiceFigures = invoice.computeInvoiceFigures(scenario);
    const checkoutFigures = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual({
      subtotal: invoiceFigures.subtotal,
      discount: invoiceFigures.discount,
      tax: invoiceFigures.tax,
      cgst: invoiceFigures.cgst,
      sgst: invoiceFigures.sgst,
      total: invoiceFigures.total,
      rates: invoiceFigures.rows.map((row) => row.gstPercent)
    }, {
      subtotal: checkoutFigures.subtotal,
      discount: checkoutFigures.discount,
      tax: checkoutFigures.tax,
      cgst: checkoutFigures.cgst,
      sgst: checkoutFigures.sgst,
      total: checkoutFigures.total,
      rates: checkoutFigures.lines.map((line) => line.gstPercent)
    }, `order #${scenario.id}`);
  }
});
