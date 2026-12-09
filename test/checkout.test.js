const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const config = require('../config');
const store = require('../lib/store');

async function openShop(t) {
  let db = {
    products: [{ id: 5, name: 'Oil', sku: 'OIL', hsn: '1508', price: 1120, stock: 3, reserved: 1 }],
    orders: [], nextOrderId: 1001, customers: [], auditLog: []
  };
  t.mock.method(store, 'read', () => structuredClone(db));
  t.mock.method(store, 'write', updated => { db = structuredClone(updated); });
  t.mock.method(store, 'appendAudit', () => {});
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve())));
  const base = 'http://127.0.0.1:' + server.address().port;
  return {
    post: (path, body) => fetch(base + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }),
    get: path => fetch(base + path),
    snapshot: () => structuredClone(db)
  };
}

test('checkout and preview reject invalid quantities before an order or stock write', async t => {
  const shop = await openShop(t);
  const before = shop.snapshot();
  for (const qty of [0, '0', -1, 1.5, '1x', null, true, [1], Number.MAX_SAFE_INTEGER + 1]) {
    const body = { items: [{ id: 5, qty }] };
    for (const path of ['/api/orders', '/api/pricing/preview']) {
      assert.equal((await shop.post(path, body)).status, 400, path + ' qty=' + JSON.stringify(qty));
    }
  }
  assert.deepEqual(shop.snapshot(), before);
});

test('a saved checkout keeps its sale-time GST and coupon through reprint and cancellation', async t => {
  const shop = await openShop(t);
  const active = config.coupons.SAVE10.active;
  const slab = config.tax.hsnSlabs['1508'];
  t.after(() => {
    config.tax.hsnSlabs['1508'] = slab;
    config.coupons.SAVE10.active = active;
  });
  config.tax.hsnSlabs['1508'] = 7;
  const body = { items: [{ id: 5, qty: '2' }], status: 'pending', coupon: 'SAVE10' };
  const beforeSale = shop.snapshot();
  const over = await shop.post('/api/orders', { items: [{ id: 5, qty: 1 }, { id: 5, qty: 2 }] });
  assert.equal(over.status, 409);
  assert.deepEqual(shop.snapshot(), beforeSale);
  const preview = await (await shop.post('/api/pricing/preview', body)).json();
  const sale = await shop.post('/api/orders', body);
  assert.equal(sale.status, 201);
  const order = await sale.json();
  assert.equal(order.tax, 146.30);
  assert.equal(order.total, 2236.30);
  assert.equal(preview.totals.total, order.total);
  assert.equal(shop.snapshot().products[0].stock, 1);
  config.tax.hsnSlabs['1508'] = 18;
  config.coupons.SAVE10.active = false;
  const print = await (await shop.get('/orders/' + order.id + '/invoice')).text();
  assert.match(print, />7%<\/td>/);
  assert.match(print, /₹146\.30/);
  assert.match(print, /₹2236\.30/);
  assert.match(print, /-₹150\.00/);
  assert.doesNotMatch(print, /Accountant Reconciliation Notice/);
  assert.equal((await (await shop.get('/api/reports/gst-reconciliation')).json()).mismatchCount, 0);
  const cancelUrl = '/api/orders/' + order.id + '/cancel';
  assert.equal((await shop.post(cancelUrl, {})).status, 200);
  const restored = shop.snapshot();
  assert.equal(restored.products[0].stock, 3);
  assert.equal(restored.products[0].reserved, 1);
  assert.equal((await shop.post(cancelUrl, {})).status, 400);
  assert.deepEqual(shop.snapshot(), restored);
});
