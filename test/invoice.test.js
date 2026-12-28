'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

const order = {
  id: 1002,
  coupon: 'SAVE10',
  items: [
    { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
    { name: 'Oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
  ],
  total: 963.90,
  tax: 45.90
};

test('order #1002 prints the discounted GST and total without a false warning', () => {
  const html = invoice.render(order);
  assert.match(html, /₹963\.90/);
  assert.match(html, /₹45\.90/);
  assert.match(html, /-₹102\.00/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('order #1004 caps SAVE10 at ₹150 before calculating 5% GST', () => {
  const figures = invoice.computeInvoiceFigures({
    coupon: 'SAVE10',
    items: [{ name: 'Groundnut oil', hsn: '1508', price: 280, qty: 8 }]
  });
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 104.50);
  assert.equal(figures.total, 2194.50);
});

test('mixed HSN rates use the discounted base and preserve the printed gross amounts', () => {
  const figures = invoice.computeInvoiceFigures({
    coupon: 'FLAT50',
    items: [
      { name: 'Rice', hsn: '1006', price: 100, qty: 2 },
      { name: 'Ghee', hsn: '0405', price: 300, qty: 1 }
    ]
  });
  assert.deepEqual(figures.rows.map(r => [r.gstPercent, r.line, r.lineTax]),
    [[5, 200, 9], [12, 300, 32.40]]);
  assert.equal(figures.total, 491.40);
});

test('without a coupon, odd paise are retained in the GST split', () => {
  const figures = invoice.computeInvoiceFigures({
    items: [{ name: 'Rice', hsn: '1006', price: 101, qty: 1 }]
  });
  assert.equal(figures.cgst, 2.53);
  assert.equal(figures.sgst, 2.52);
  assert.equal(figures.total, 106.05);
});

test('audit still detects a changed ledger amount independently of invoice pricing', () => {
  const changed = { ...order, id: 1009, total: 964.90 };
  const audit = reports.getGstReconciliation({ orders: [order, changed] });
  assert.equal(audit.mismatchCount, 1);
  assert.equal(audit.totalDelta, 1);
  assert.match(invoice.render(changed), /Accountant Reconciliation Notice/);
});
