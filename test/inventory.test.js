const assert = require('node:assert/strict');
const { once } = require('node:events');
const { test } = require('node:test');
const app = require('../server');
const store = require('../lib/store');

test('order inventory through the HTTP API', async (t) => {
  const initialDb = {
    products: [
      { id: 1, name: 'Rice', price: 100, stock: 3, reserved: 2 },
      { id: 2, name: 'Tea', price: 50, stock: 6, reserved: 1 },
      { id: 3, name: 'Dal', price: 80, stock: 2, reserved: 2 },
      { id: 4, name: 'Sugar', price: 40, stock: 2 }
    ],
    orders: [],
    customers: [{ id: 1, name: 'Customer', creditLimit: 2000, totalBilled: 0, balance: 0 }],
    auditLog: [],
    nextOrderId: 1001
  };
  let db;
  let writes;
  t.mock.method(store, 'read', () => structuredClone(db));
  t.mock.method(store, 'write', (updated) => {
    db = JSON.parse(JSON.stringify(updated));
    writes++;
  });
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await once(server, 'listening');

  async function post(path, body) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/orders' + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  }

  function reset() {
    db = structuredClone(initialDb);
    writes = 0;
  }

  await t.test('sells the last sellable unit and rejects another sale', async () => {
    reset();
    const order = { items: [{ id: 1, qty: 1 }] };
    assert.equal((await post('', order)).status, 201);
    assert.deepEqual(db.products[0], { ...initialDb.products[0], stock: 2 });
    const saved = structuredClone(db);
    const rejected = await post('', order);
    assert.equal(rejected.status, 409);
    assert.match(rejected.body.error, /0 sellable available/);
    assert.deepEqual(db, saved);
    assert.equal(writes, 1);
  });

  await t.test('rejects a single line or duplicate lines above availability', async () => {
    reset();
    for (const items of [
      [{ id: 2, qty: 6 }],
      [{ id: 1, qty: 1 }, { id: 2, qty: 3 }, { id: '2', qty: 3 }],
      [{ id: 3, qty: 1 }]
    ]) {
      assert.equal((await post('', { items, customerId: 1, paymentMode: 'khata' })).status, 409);
      assert.deepEqual(db, initialDb);
    }
    assert.equal(writes, 0);
  });

  await t.test('accepts duplicate lines at the limit and restores all products on cancel', async () => {
    reset();
    const result = await post('', {
      items: [{ id: 2, qty: 2 }, { id: 1, qty: 1 }, { id: '2', qty: 3 }, { id: 4, qty: 2 }],
      customerId: 1,
      paymentMode: 'khata',
      status: 'pending'
    });
    assert.equal(result.status, 201);
    assert.deepEqual(result.body.items.map(({ id, qty }) => [id, qty]), [[2, 2], [1, 1], [2, 3], [4, 2]]);
    assert.deepEqual(db.products.map(({ stock }) => stock), [2, 1, 2, 0]);
    assert.equal(db.customers[0].balance, result.body.total);

    const path = '/' + result.body.id + '/cancel';
    const cancelled = await post(path, { reason: 'Test return' });
    assert.equal(cancelled.status, 200);
    assert.equal(cancelled.body.status, 'cancelled');
    assert.equal(cancelled.body.cancelReason, 'Test return');
    assert.ok(cancelled.body.cancelledAt);
    assert.deepEqual(db.orders[0], cancelled.body);
    assert.deepEqual(db.products, initialDb.products);
    assert.deepEqual(db.customers, initialDb.customers);
    assert.deepEqual(db.auditLog.map(({ action }) => action), ['ORDER_CANCELLED', 'ORDER_CREATED']);

    const saved = structuredClone(db);
    assert.equal((await post(path, {})).status, 400);
    assert.equal((await post('/9999/cancel', {})).status, 400);
    assert.deepEqual(db, saved);
    assert.equal(writes, 2);
  });

  await t.test('restores older productId lines and skips products no longer in the catalog', async () => {
    reset();
    db.orders.push({
      id: 1000,
      status: 'completed',
      items: [{ productId: '1', qty: '4' }, { productId: 999, qty: 1 }, { id: 2, qty: 1 }]
    });
    assert.equal((await post('/1000/cancel', {})).status, 200);
    assert.deepEqual(db.products, [
      { ...initialDb.products[0], stock: 7 },
      { ...initialDb.products[1], stock: 7 },
      initialDb.products[2],
      initialDb.products[3]
    ]);
    assert.equal(writes, 1);
  });
});
