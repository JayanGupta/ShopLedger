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
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: undefined },
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1, gstRate: undefined }
    ],
    invoice: { subtotal: 1090, discount: 0, tax: 86, cgst: 43, sgst: 43, total: 1176, rates: [5, 12] },
    checkout: { subtotal: 1090, discount: 0, tax: 86, total: 1176 }
  },
  {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: undefined },
      { name: 'Ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1, gstRate: undefined }
    ],
    invoice: { subtotal: 1090, discount: 109, tax: 77.4, cgst: 38.7, sgst: 38.7, total: 1058.4, rates: [5, 12] },
    checkout: { subtotal: 1090, discount: 109, tax: 77.4, total: 1058.4 }
  },
  {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: undefined }
    ],
    invoice: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, rates: [5] },
    checkout: { subtotal: 2240, discount: 150, tax: 104.5, total: 2194.5 }
  },
  {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Coffee', sku: 'COF-001', hsn: '0901', price: 100, qty: 1, gstRate: undefined }
    ],
    invoice: { subtotal: 100, discount: 0, tax: 18, cgst: 9, sgst: 9, total: 118, rates: [18] },
    checkout: { subtotal: 100, discount: 0, tax: 18, total: 118 }
  }
];

for (const order of orders) {
  test(`invoice figures match checkout for order #${order.id}`, () => {
    const actual = invoice.computeInvoiceFigures(order);
    const billed = pricing.computeTotals(order.items, order.coupon);

    assert.deepEqual({
      subtotal: actual.subtotal,
      discount: actual.discount,
      tax: actual.tax,
      cgst: actual.cgst,
      sgst: actual.sgst,
      total: actual.total,
      rates: actual.rows.map(row => row.gstPercent)
    }, order.invoice);
    assert.deepEqual({
      subtotal: billed.subtotal,
      discount: billed.discount,
      tax: billed.tax,
      total: billed.total
    }, order.checkout);
    assert.deepEqual(actual.rows.map(row => ({
      gstPercent: row.gstPercent,
      line: row.line,
      discount: row.discount,
      taxable: row.taxable,
      lineTax: row.lineTax
    })), billed.lines.map(line => ({
      gstPercent: line.gstPercent,
      line: line.gross,
      discount: line.discount,
      taxable: line.taxable,
      lineTax: line.tax
    })));
    const html = invoice.render(order);
    assert.match(html, /<th class="r">Discount<\/th>/);
    assert.match(html, /<th class="r">Taxable<\/th>/);
    assert.match(html, /<tr><td>CGST<\/td>/);
    assert.match(html, /<tr><td>SGST<\/td>/);
  });
}
