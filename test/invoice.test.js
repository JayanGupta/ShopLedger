'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'order #1001, mixed 5% and 12% items, no coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { name: 'Rice', sku: 'RICE', hsn: '1006', price: 1000, qty: 1 },
        { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 500, qty: 1 }
      ]
    }
  },
  {
    name: 'order #1002, SAVE10 coupon',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { name: 'Pulses', sku: 'DAL', hsn: '0713', price: 500, qty: 1 },
        { name: 'Ghee', sku: 'GHEE', hsn: '0405', price: 500, qty: 1 }
      ]
    }
  },
  {
    name: 'order #1004, SAVE10 capped at ₹150 on ₹2,240',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { name: 'Tea', sku: 'TEA', hsn: '0902', price: 2240, qty: 1 }
      ]
    }
  },
  {
    name: 'order #1008, all 18% items, no coupon',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { name: 'Tea', sku: 'TEA', hsn: '0902', price: 1200, qty: 1 },
        { name: 'Coffee', sku: 'COFFEE', hsn: '0901', price: 800, qty: 1 }
      ]
    }
  }
];

for (const { name, order } of cases) {
  test(`FIXED BEHAVIOUR: invoice figures match checkout for ${name}`, () => {
    const figures = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);

    assert.equal(figures.subtotal, checkout.subtotal);
    assert.equal(figures.discount, checkout.discount);
    assert.equal(figures.tax, checkout.tax);
    assert.equal(figures.cgst, checkout.cgst);
    assert.equal(figures.sgst, checkout.sgst);
    assert.equal(figures.total, checkout.total);
    assert.deepEqual(
      figures.rows.map((row) => ({ gstPercent: row.gstPercent, lineTax: row.lineTax })),
      checkout.lines.map((line) => ({ gstPercent: line.gstPercent, lineTax: line.tax }))
    );

    const html = invoice.render(order);
    assert.match(html, /<th class="r">Discount<\/th>/);
    assert.match(html, /<tr><td>CGST<\/td>/);
    assert.match(html, /<tr><td>SGST<\/td>/);
    for (const row of figures.rows) {
      assert.ok(html.includes(`${row.gstPercent}%`));
      assert.ok(html.includes(`₹${row.discount.toFixed(2)}`));
      assert.ok(html.includes(`₹${row.lineTax.toFixed(2)}`));
    }
  });
}
