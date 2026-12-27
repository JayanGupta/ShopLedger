'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// These in-memory order lines mirror the checkout's stored fields. gstRate is
// null because orders persist HSN, price, and quantity, not a separate rate.
const orders = [
  {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: null, price: 1000, qty: 1 },
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', gstRate: null, price: 500, qty: 1 }
    ]
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'RICE', hsn: '1006', gstRate: null, price: 1000, qty: 1 }
    ]
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Ghee', sku: 'GHEE', hsn: '0405', gstRate: null, price: 2240, qty: 1 }
    ]
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'TEA', hsn: '0902', gstRate: null, price: 1000, qty: 1 }
    ]
  }
];

function figures(order) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  return { checkout, printed };
}

test('CURRENT BEHAVIOUR: invoice order #1001 uses the 5% and 12% HSN slabs', () => {
  const { checkout, printed } = figures(orders[0]);
  assert.deepEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
      cgst: printed.cgst, sgst: printed.sgst, total: printed.total,
      rates: printed.rows.map(row => row.gstPercent), lineTaxes: printed.rows.map(row => row.lineTax) },
    { subtotal: 1500, discount: 0, tax: 110, cgst: 55, sgst: 55,
      total: 1610, rates: [5, 12], lineTaxes: [50, 60] }
  );
  assert.deepEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 1500, discount: 0, tax: 110, total: 1610 }
  );
});

test('CURRENT BEHAVIOUR: invoice order #1002 applies SAVE10 to the pre-tax subtotal', () => {
  const { checkout, printed } = figures(orders[1]);
  assert.deepEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax, total: printed.total,
      rates: printed.rows.map(row => row.gstPercent) },
    { subtotal: 1000, discount: 100, tax: 45, total: 945, rates: [5] }
  );
  assert.deepEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 1000, discount: 100, tax: 45, total: 945 }
  );
});

test('CURRENT BEHAVIOUR: invoice order #1004 applies the SAVE10 cap to ₹2,240 before tax', () => {
  const { checkout, printed } = figures(orders[2]);
  assert.deepEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax, total: printed.total,
      rates: printed.rows.map(row => row.gstPercent) },
    { subtotal: 2240, discount: 150, tax: 250.8, total: 2340.8, rates: [12] }
  );
  assert.deepEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 2240, discount: 150, tax: 250.8, total: 2340.8 }
  );
});

test('CURRENT BEHAVIOUR: invoice order #1008 remains correct for an 18% HSN item', () => {
  const { checkout, printed } = figures(orders[3]);
  assert.deepEqual(
    { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
      cgst: printed.cgst, sgst: printed.sgst, total: printed.total,
      rates: printed.rows.map(row => row.gstPercent) },
    { subtotal: 1000, discount: 0, tax: 180, cgst: 90, sgst: 90, total: 1180, rates: [18] }
  );
  assert.deepEqual(
    { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
    { subtotal: 1000, discount: 0, tax: 180, total: 1180 }
  );
});

test('invoice figures match checkout HSN slabs and capped pre-tax discounts', () => {
  for (const order of orders) {
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const printed = invoice.computeInvoiceFigures(order);

    assert.deepEqual(
      { subtotal: printed.subtotal, discount: printed.discount, tax: printed.tax,
        cgst: printed.cgst, sgst: printed.sgst, total: printed.total },
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax,
        cgst: checkout.cgst, sgst: checkout.sgst, total: checkout.total },
      'order #' + order.id
    );
    assert.deepEqual(
      printed.rows.map(row => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkout.lines.map(line => ({ gstPercent: line.gstPercent, lineTax: line.tax })),
      'order #' + order.id + ' line GST'
    );
  }
});
