const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const config = require('../config');
const db = require('../data/db.json');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');
const store = require('../lib/store');

test('the existing all-18%-GST order still prints its original amount', () => {
  const order = db.orders.find(({ id }) => id === 1008);
  const bill = invoice.computeInvoiceFigures(order);
  assert.equal(bill.tax, 90);
  assert.equal(bill.total, 590);
  assert.match(invoice.render(order), /Invoice Total<\/td><td class="r">₹590\.00/);
});

test('all eight seeded invoices reconcile, including capped coupons and mixed GST', () => {
  const expected = [
    [0, 66.9, 676.9], [102, 45.9, 963.9], [50, 49.35, 399.35],
    [150, 104.5, 2194.5], [50, 91.96, 1041.96], [60.5, 155.61, 1305.11],
    [0, 127, 1407], [0, 90, 590]
  ];
  assert.deepEqual(db.orders.map(order => {
    const { discount, tax, total } = invoice.computeInvoiceFigures(order);
    return [discount, tax, total];
  }), expected);
  const mixedOrder = invoice.computeInvoiceFigures(db.orders[2]);
  assert.deepEqual(mixedOrder.rows.map(row => [row.gstPercent, row.lineTax]), [
    [12, 27.3], [18, 22.05]
  ]);
  assert.equal(reports.getGstReconciliation(db).mismatchCount, 0);
});

test('legacy invoices use the recorded discount and surface a real tax discrepancy', t => {
  const order = structuredClone(db.orders[1]);
  t.mock.method(require('../lib/coupons'), 'calculateDiscount', () => 0);
  const bill = invoice.computeInvoiceFigures(order);
  assert.deepEqual([bill.discount, bill.tax, bill.total], [102, 45.9, 963.9]);
  assert.equal(bill.rows.reduce((sum, row) => sum + Math.round(row.lineTax * 100), 0), 4590);

  order.tax = 46.9;
  order.total = 964.9;
  const html = invoice.render(order);
  assert.match(html, /Invoice Total<\/td><td class="r">₹964\.90/);
  assert.match(html, /Accountant Reconciliation Notice/);
  assert.equal(reports.getGstReconciliation({ orders: [order] }).mismatchCount, 1);
});

test('a new printable invoice keeps its checkout line figures after rules change', async t => {
  let saved = structuredClone(db);
  t.mock.method(store, 'read', () => structuredClone(saved));
  t.mock.method(store, 'write', next => { saved = structuredClone(next); });
  const server = require('../server').listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const checkout = await fetch(base + '/api/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: [{ id: 5, qty: 2 }], coupon: 'SAVE10' })
  });
  assert.equal(checkout.status, 201);
  const order = await checkout.json();
  assert.equal(order.total, 2194.5);

  const previousRate = config.tax.hsnSlabs['1508'];
  const previousCap = config.coupons.SAVE10.maxDiscount;
  t.after(() => {
    config.tax.hsnSlabs['1508'] = previousRate;
    config.coupons.SAVE10.maxDiscount = previousCap;
  });
  config.tax.hsnSlabs['1508'] = 18;
  config.coupons.SAVE10.maxDiscount = 5;

  const printed = await fetch(base + '/orders/' + order.id + '/invoice');
  assert.equal(printed.status, 200);
  const html = await printed.text();
  assert.match(html, />5%<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2194\.50/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  assert.equal(reports.getGstReconciliation({ orders: [saved.orders.at(-1)] }).mismatchCount, 0);
});
