const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const examples = [
  { id: 1001, coupon: '', items: [{ name: 'Tea', price: 140, qty: 2, hsn: '0902' }, { name: 'Dal', price: 165, qty: 2, hsn: '0713' }], old: { subtotal: 610, discount: 0, tax: 109.8, total: 719.8, gst: [18, 18] } },
  { id: 1002, coupon: 'SAVE10', items: [{ name: 'Rice', price: 640, qty: 1, hsn: '1006' }, { name: 'Oil', price: 190, qty: 2, hsn: '1512' }], old: { subtotal: 1020, discount: 120.36, tax: 183.6, total: 1083.24, gst: [18, 18] } },
  { id: 1004, coupon: 'SAVE10', items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }], old: { subtotal: 2240, discount: 264.32, tax: 403.2, total: 2378.88, gst: [18] } },
  { id: 1008, coupon: '', items: [{ name: 'Tea', price: 140, qty: 1, hsn: '0902' }, { name: 'Kokum', price: 180, qty: 2, hsn: '2106' }], old: { subtotal: 500, discount: 0, tax: 90, total: 590, gst: [18, 18] } }
];

test('invoice matches checkout HSN slabs and capped pre-tax discount for the ticket cases', () => {
  for (const sample of examples) {
    const order = { items: sample.items, coupon: sample.coupon };
    const result = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(sample.items, sample.coupon);
    assert.equal(result.subtotal, checkout.subtotal, `order ${sample.id} subtotal`);
    assert.equal(result.discount, checkout.discount, `order ${sample.id} coupon discount`);
    assert.equal(result.tax, checkout.tax, `order ${sample.id} GST`);
    assert.equal(result.total, checkout.total, `order ${sample.id} total`);
    assert.deepEqual(result.rows.map(row => row.gstPercent), checkout.lines.map(line => line.gstPercent));
  }
});
