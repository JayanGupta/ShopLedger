'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 100, qty: 2 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', gstRate: 12, price: 200, qty: 1 }
    ],
    checkout: { subtotal: 400, discount: 0, tax: 34, total: 434 },
    invoice: { subtotal: 400, discount: 0, tax: 34, total: 434, rowRates: [5, 12], rowTaxes: [10, 24] }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: 5, price: 300, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', gstRate: 12, price: 300, qty: 1 }
    ],
    checkout: { subtotal: 600, discount: 60, tax: 45.9, total: 585.9 },
    invoice: { subtotal: 600, discount: 60, tax: 45.9, total: 585.9, rowRates: [5, 12], rowTaxes: [13.5, 32.4] }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice bulk', sku: 'RICE-B', hsn: '1006', gstRate: 5, price: 1000, qty: 1 },
      { name: 'Ghee bulk', sku: 'GHEE-B', hsn: '0405', gstRate: 12, price: 1240, qty: 1 }
    ],
    checkout: { subtotal: 2240, discount: 150, tax: 185.49, total: 2275.49 },
    invoice: { subtotal: 2240, discount: 150, tax: 185.49, total: 2275.49, rowRates: [5, 12], rowTaxes: [46.65, 138.84] }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'TEA', hsn: '0902', gstRate: 18, price: 500, qty: 1 },
      { name: 'Coffee', sku: 'COF', hsn: '0901', gstRate: 18, price: 500, qty: 1 }
    ],
    checkout: { subtotal: 1000, discount: 0, tax: 180, total: 1180 },
    invoice: { subtotal: 1000, discount: 0, tax: 180, total: 1180, rowRates: [18, 18], rowTaxes: [90, 90] }
  }
];

for (const sample of cases) {
  test(`order #${sample.id} invoice figures match checkout`, () => {
    const checkout = pricing.computeTotals(sample.items, sample.coupon);
    const actual = invoice.computeInvoiceFigures({
      id: sample.id,
      coupon: sample.coupon,
      items: sample.items
    });

    assert.deepEqual(
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      sample.checkout
    );
    assert.deepEqual(
      {
        subtotal: actual.subtotal,
        discount: actual.discount,
        tax: actual.tax,
        total: actual.total,
        rowRates: actual.rows.map((row) => row.gstPercent),
        rowTaxes: actual.rows.map((row) => row.lineTax)
      },
      sample.invoice
    );
  });
}

test('SAVE10 order #1002 invoice figures match checkout', () => {
  const sample = cases.find((entry) => entry.id === 1002);
  const checkout = pricing.computeTotals(sample.items, sample.coupon);
  const actual = invoice.computeInvoiceFigures({
    id: sample.id,
    coupon: sample.coupon,
    items: sample.items
  });

  assert.deepEqual(
    { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, total: actual.total },
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total }
  );
});
