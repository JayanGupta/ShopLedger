'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001 invoice matches checkout HSN GST for tea and dal',
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2 },
      { name: 'Unpolished Toor Dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2 }
    ],
    expected: { subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9, gst: [18, 5] }
  },
  {
    name: '#1002 SAVE10 invoice matches checkout discount before tax',
    coupon: 'SAVE10',
    items: [
      { name: 'Indrayani Basmati Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
      { name: 'Sunflower Oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
    ],
    expected: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9, gst: [5, 5] }
  },
  {
    name: '#1004 SAVE10 invoice matches checkout discount cap',
    coupon: 'SAVE10',
    items: [
      { name: 'Groundnut Oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
    ],
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5, gst: [5] }
  },
  {
    name: '#1008 invoice matches checkout for 18% items without a coupon',
    coupon: '',
    items: [
      { name: 'Assam CTC Masala Chai', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1 },
      { name: 'Kokum Sherbet Concentrate', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2 }
    ],
    expected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590, gst: [18, 18] }
  }
];

for (const scenario of cases) {
  test(scenario.name, () => {
    const order = { id: scenario.name, coupon: scenario.coupon, items: scenario.items };
    const actual = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(scenario.items, scenario.coupon);

    assert.deepEqual(
      { subtotal: actual.subtotal, discount: actual.discount, tax: actual.tax, cgst: actual.cgst, sgst: actual.sgst, total: actual.total, gst: actual.rows.map(row => row.gstPercent) },
      scenario.expected
    );
    assert.equal(actual.subtotal, checkout.subtotal);
    assert.equal(actual.discount, checkout.discount);
    assert.equal(actual.tax, checkout.tax);
    assert.equal(actual.cgst, checkout.cgst);
    assert.equal(actual.sgst, checkout.sgst);
    assert.equal(actual.total, checkout.total);
    assert.deepEqual(actual.rows.map(row => row.gstPercent), checkout.lines.map(line => line.gstPercent));
    assert.deepEqual(actual.rows.map(row => row.lineTax), checkout.lines.map(line => line.tax));
  });
}
