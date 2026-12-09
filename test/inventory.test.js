const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const seed = require('../data/db.json');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
const store = require('../lib/store');

test('the full sellable balance can be sold without touching reserved stock', () => {
  const products = [{ id: 1, name: 'Oil', stock: 4, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  inventory.reserve(products, [{ id: 1, qty: 1 }]);
  assert.deepEqual(products, [{ id: 1, name: 'Oil', stock: 3, reserved: 3 }]);
});

test('separate lines for the same SKU draw from a single sellable balance', () => {
  const products = [{ id: 1, name: 'Oil', stock: 5, reserved: 2 }];
  const overflow = [{ id: 1, qty: 2 }, { id: '1', qty: 2 }];
  assert.equal(inventory.check(products, overflow).ok, false);
  assert.equal(inventory.reserve(products, overflow).ok, false);
  assert.equal(products[0].stock, 5);
});

test('cancelling a seeded Khata order restores stock and reverses the debit once', () => {
  const db = structuredClone(seed);
  const order = orders.get(db, 1007);
  const customer = db.customers.find(({ id }) => id === order.customerId);
  const billedBefore = customer.totalBilled;
  const itemsBefore = order.items.map(({ id, qty }) => {
    const product = inventory.find(db.products, id);
    return { product, qty, stock: product.stock, reserved: product.reserved };
  });

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.equal(customer.totalBilled, billedBefore - order.total);
  for (const { product, qty, stock, reserved } of itemsBefore) {
    assert.equal(product.stock, stock + qty);
    assert.equal(product.reserved, reserved);
  }
  const saved = structuredClone(db);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db, saved);
});

test('a cancellation with a missing product leaves stock, status and Khata unchanged', () => {
  const db = structuredClone(seed);
  const order = orders.get(db, 1007);
  db.products = db.products.filter(({ id }) => id !== order.items.at(-1).id);
  const before = structuredClone(db);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db, before);
});

test('historical productId lines restore numeric stock and preserve quote holds', () => {
  const products = [{ id: 1, name: 'Oil', stock: '4', reserved: '3' }];
  assert.equal(inventory.restoreOrderStock(products, [{ productId: '1', qty: '2' }]).ok, true);
  assert.deepEqual(products[0], { id: 1, name: 'Oil', stock: 6, reserved: '3' });
  inventory.release(products, [{ productId: '1', qty: 1 }]);
  assert.deepEqual(products[0], { id: 1, name: 'Oil', stock: 6, reserved: 2 });
});

test('checkout and cancellation round-trip the exact last unit through HTTP', async t => {
  let saved = structuredClone(seed);
  const candidate = saved.products.find(({ sku }) => sku === 'SPC-001');
  const originalStock = candidate.stock;
  t.mock.method(store, 'read', () => structuredClone(saved));
  t.mock.method(store, 'write', next => { saved = structuredClone(next); });
  const server = require('../server').listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (path, body) => fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const before = structuredClone(saved);
  const fractional = await post('/api/orders', { items: [{ id: candidate.id, qty: 1.5 }] });
  assert.equal(fractional.status, 400);
  const preCancelled = await post('/api/orders', { items: [{ id: candidate.id, qty: 1 }], status: 'cancelled' });
  assert.equal(preCancelled.status, 400);
  assert.deepEqual(saved, before);
  const checkedOut = await post('/api/orders', { items: [{ id: candidate.id, qty: 1 }], status: 'pending' });
  assert.equal(checkedOut.status, 201);
  const { id } = await checkedOut.json();
  assert.equal(inventory.find(saved.products, candidate.id).stock, originalStock - 1);
  const cancelled = await post('/api/orders/' + id + '/cancel', {});
  assert.equal(cancelled.status, 200);
  assert.deepEqual(inventory.find(saved.products, candidate.id), candidate);
  assert.equal((await post('/api/orders/' + id + '/cancel', {})).status, 400);
  assert.deepEqual(inventory.find(saved.products, candidate.id), candidate);
});
