const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

test('a full-price default-rate sale keeps the original row and invoice figures', () => {
  const order = { items: [{ id: 1, name: 'Sample', price: 50, qty: 2 }] };
  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.total, 118);
  assert.equal(figures.tax, 18);
  assert.deepEqual(figures.rows[0], {
    name: 'Sample', sku: '-', hsn: '-', qty: 2, price: 50, gstPercent: 18, line: 100, lineTax: 18
  });
});

test('mixed HSN slabs and a capped coupon match checkout down to the final paise', () => {
  const items = [
    { id: 1, name: 'Rice', hsn: '1006', price: 100, qty: 10 },
    { id: 2, name: 'Butter', hsn: '0405', price: 400, qty: 2 },
    { id: 3, name: 'Tea', hsn: '0902', price: 200, qty: 1 }
  ];
  const billed = pricing.computeTotals(items, 'SAVE10');
  const order = { id: 1, items, coupon: 'SAVE10', total: billed.total, tax: billed.tax,
    discount: billed.discount, subtotal: billed.subtotal };
  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.total, 2018.35);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 168.35);
  assert.deepEqual([figures.cgst, figures.sgst], [84.18, 84.17]);
  assert.deepEqual(figures.rows.map(r => [r.gstPercent, r.lineTax]), [[5, 46.25], [12, 88.8], [18, 33.3]]);
  assert.equal(reports.getGstReconciliation({ orders: [order] }).mismatchCount, 0);
  const html = invoice.render(order);
  for (const value of ['84.18', '84.17', '2018.35']) assert.ok(html.includes('₹' + value));
});

test('printing a historical sale preserves its billed totals and still flags pricing drift', () => {
  const order = { id: 8, items: [{ id: 1, name: 'Sample', hsn: '1006', price: 100, qty: 1 }],
    subtotal: 100, discount: 0, tax: 12, total: 112 };
  const html = invoice.render(order);
  assert.match(html, /Invoice Total<\/td><td[^>]*>₹112\.00/);
  assert.match(html, /₹12\.00/);
  assert.match(html, /Accountant Reconciliation Notice/);
  assert.equal(reports.getGstReconciliation({ orders: [order] }).mismatchCount, 1);
});
