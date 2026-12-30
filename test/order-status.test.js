const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const store = require('../lib/store');

async function setup(t) {
  const db = {
    products: [{ id: 1, name: 'Rice', hsn: '1006', price: 640, stock: 18 }],
    customers: [{ id: 1, name: 'Meera', openingBalance: 1232.01, balance: 1232.01 }],
    orders: [],
    nextOrderId: 1009,
    auditLog: []
  };
  t.mock.method(store, 'read', () => db);
  const write = t.mock.method(store, 'write', () => {});
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api/orders';
  const submit = status => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: [{ id: 1, qty: 1 }], paymentMode: 'khata', customerId: 1, status })
  });
  return { db, write, submit };
}

test('rejects cancelled and invalid orders without changing stock, Khata or history', async t => {
  const { db, write, submit } = await setup(t);
  const before = structuredClone(db);
  for (const status of ['cancelled', 'unknown', '', null, false, 0, ['pending']]) {
    const response = await submit(status);
    assert.equal(response.status, 400);
    assert.deepEqual(db, before);
    assert.equal(write.mock.callCount(), 0);
  }
});

test('accepts pending and completed orders and defaults omitted status to completed', async t => {
  const { db, write, submit } = await setup(t);
  for (const status of ['pending', 'completed', undefined]) {
    const response = await submit(status);
    assert.equal(response.status, 201);
    assert.equal((await response.json()).status, status ?? 'completed');
  }
  assert.deepEqual(db.orders.map(order => order.status), ['pending', 'completed', 'completed']);
  assert.equal(db.products[0].stock, 15);
  assert.equal(db.customers[0].balance, 3248.01);
  assert.equal(write.mock.callCount(), 3);
});
