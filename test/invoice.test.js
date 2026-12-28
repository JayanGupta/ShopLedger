const test = require('node:test');
const assert = require('node:assert/strict');
const { startApp } = require('./helper');

test('saved orders match their invoices', async function (t) {
  const app = await startApp(t);
  const r = await app.get('/api/reports/gst-reconciliation');
  assert.equal(r.totalChecked, 8);
  assert.equal(r.mismatchCount, 0);
  const row = function (id) { return r.rows.find(function (x) { return x.orderId === id; }); };
  assert.deepEqual([row(1002).invoiceTax, row(1002).invoiceTotal], [45.9, 963.9]);
  assert.deepEqual([row(1004).invoiceDiscount, row(1004).invoiceTotal], [150, 2194.5]);
  assert.equal(row(1007).invoiceTax, 127);
});

test('new orders match their invoices for every coupon', async function (t) {
  const app = await startApp(t, function (db) {
    db.products.forEach(function (p) { p.stock = 1000; });
  });
  const items = [{ id: 1, qty: 3 }, { id: 7, qty: 1 }, { id: 8, qty: 3 }, { id: 3, qty: 7 }];
  for (const coupon of ['', 'SAVE10', 'FLAT50', 'WELCOME', 'WHOLESALE15']) {
    const res = await app.post('/api/orders', { items: items, coupon: coupon });
    assert.equal(res.status, 201);
    const html = await app.text('/orders/' + res.body.id + '/invoice');
    assert.ok(html.includes('Invoice Total</td><td class="r">₹' + res.body.total.toFixed(2)), coupon);
    assert.ok(!html.includes('Reconciliation Notice'), coupon);
  }
});

test('a wrong saved total is still flagged', async function (t) {
  const app = await startApp(t, function (db) { db.orders[1].total = 999; });
  assert.equal((await app.get('/api/reports/gst-reconciliation')).mismatchCount, 1);
  assert.ok((await app.text('/orders/1002/invoice')).includes('Reconciliation Notice'));
});
