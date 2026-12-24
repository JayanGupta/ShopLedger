const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const store = require('../lib/store');

let server;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
});
after(() => server.close());

function setup(t) {
  const db = {
    products: [1, 2].map(id => ({ id, stock: 10, price: 100, hsn: '1006' })),
    customers: [{ id: 1, name: 'Meera', totalBilled: 0, balance: 0 }],
    orders: [], auditLog: [], nextOrderId: 1
  };
  t.mock.method(store, 'read', () => db);
  t.mock.method(store, 'write', () => {});
  return db;
}

async function place(items) {
  const url = 'http://127.0.0.1:' + server.address().port + '/api/orders';
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, paymentMode: 'khata', customerId: 1 })
  });
  return { status: response.status, body: await response.json() };
}

test('an invalid later line rejects the whole sale before any changes', async t => {
  const db = setup(t);
  const original = structuredClone(db);
  for (const qty of [0, -1, 1.5, 'invalid', '2x', '1.5', '', null, undefined, true, [2]]) {
    const result = await place([{ id: 1, qty: 2 }, { id: 2, qty }]);
    assert.equal(result.status, 400, 'qty=' + JSON.stringify(qty));
    assert.match(result.body.error, /quantity/i);
    assert.deepEqual(db, original);
    assert.equal(store.write.mock.callCount(), 0);
  }
});

test('whole quantities are saved as numbers and deducted exactly once', async t => {
  const db = setup(t);
  const result = await place([{ id: 1, qty: 2 }, { id: 2, qty: '3' }]);
  assert.equal(result.status, 201);
  assert.deepEqual(db.orders[0].items.map(item => item.qty), [2, 3]);
  assert.deepEqual(db.products.map(p => p.stock), [8, 7]);
  assert.equal(db.customers[0].balance, 525);
  assert.equal(store.write.mock.callCount(), 1);
});
