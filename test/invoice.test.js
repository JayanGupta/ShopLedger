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
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1, gstRate: 12 }
    ]
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: 5 },
      { name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2, gstRate: 5 }
    ]
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: 5 }
    ]
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1, gstRate: 18 },
      { name: 'Kokum Sherbet', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2, gstRate: 18 }
    ]
  }
];

function figures(order) {
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(order.items, order.coupon)
  };
}

test('CURRENT BEHAVIOUR: order #1001 invoice uses supplied 5% and 12% GST rates', function () {
  const result = figures(orders[0]);

  assert.deepEqual(result.invoice.rows.map(row => row.gstPercent), [5, 12]);
  assert.equal(result.invoice.subtotal, 1090);
  assert.equal(result.invoice.discount, 0);
  assert.equal(result.invoice.tax, 86);
  assert.equal(result.invoice.cgst, 43);
  assert.equal(result.invoice.sgst, 43);
  assert.equal(result.invoice.total, 1176);
  assert.equal(result.checkout.tax, 86);
  assert.equal(result.checkout.total, 1176);
});

test('CURRENT BEHAVIOUR: order #1002 invoice applies SAVE10 before GST', function () {
  const result = figures(orders[1]);

  assert.equal(result.invoice.subtotal, 1020);
  assert.equal(result.invoice.discount, 102);
  assert.equal(result.invoice.tax, 45.9);
  assert.equal(result.invoice.total, 963.9);
  assert.equal(result.checkout.discount, 102);
  assert.equal(result.checkout.tax, 45.9);
  assert.equal(result.checkout.total, 963.9);
});

test('CURRENT BEHAVIOUR: order #1004 invoice applies SAVE10 maxDiscount', function () {
  const result = figures(orders[2]);

  assert.equal(result.invoice.subtotal, 2240);
  assert.equal(result.invoice.discount, 150);
  assert.equal(result.invoice.tax, 104.5);
  assert.equal(result.invoice.total, 2194.5);
  assert.equal(result.checkout.discount, 150);
  assert.equal(result.checkout.tax, 104.5);
  assert.equal(result.checkout.total, 2194.5);
});

test('CURRENT BEHAVIOUR: order #1008 invoice applies 18% to both no-coupon lines', function () {
  const result = figures(orders[3]);

  assert.deepEqual(result.invoice.rows.map(row => row.gstPercent), [18, 18]);
  assert.equal(result.invoice.subtotal, 500);
  assert.equal(result.invoice.discount, 0);
  assert.equal(result.invoice.tax, 90);
  assert.equal(result.invoice.total, 590);
  assert.equal(result.checkout.tax, 90);
  assert.equal(result.checkout.total, 590);
});


test('FIXED BEHAVIOUR: invoice matches checkout GST and totals for all ticket orders', function () {
  for (const order of orders) {
    const result = figures(order);

    assert.equal(result.invoice.subtotal, result.checkout.subtotal, `order #${order.id} subtotal`);
    assert.equal(result.invoice.discount, result.checkout.discount, `order #${order.id} discount`);
    assert.equal(result.invoice.tax, result.checkout.tax, `order #${order.id} GST`);
    assert.equal(result.invoice.cgst, result.checkout.cgst, `order #${order.id} CGST`);
    assert.equal(result.invoice.sgst, result.checkout.sgst, `order #${order.id} SGST`);
    assert.equal(result.invoice.total, result.checkout.total, `order #${order.id} total`);
    assert.deepEqual(
      result.invoice.rows.map(row => row.gstPercent),
      result.checkout.lines.map(line => line.gstPercent),
      `order #${order.id} line GST slabs`
    );
    assert.deepEqual(
      result.invoice.rows.map(row => row.lineTax),
      result.checkout.lines.map(line => line.tax),
      `order #${order.id} line GST amounts`
    );
  }
});
