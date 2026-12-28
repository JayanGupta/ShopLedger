const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const store = require('../lib/store');

async function setup(t, db) {
  t.mock.method(store, 'read', () => db);
  t.mock.method(store, 'write', () => {});
  const app = express();
  app.use(express.json());
  app.use('/api', require('../routes/orders'));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await require('node:events').once(server, 'listening');
  return (path, body) => fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

function fixture() {
  return {
    products: [{ id: 1, stock: 4, reserved: 3, price: 100 }],
    customers: [{ id: 1, name: 'Buyer', totalBilled: 0, balance: 0 }],
    orders: [], nextOrderId: 1, auditLog: []
  };
}

test('reject invalid initial status before reserving stock or charging Khata', async t => {
  const db = fixture();
  const post = await setup(t, db);
  for (const status of ['cancelled', 'unknown', null, '']) {
    for (const paymentMode of ['cash', 'khata']) {
      const response = await post('orders', {
        status, paymentMode, customerId: 1, items: [{ id: 1, qty: 1 }]
      });
      assert.equal(response.status, 400);
      assert.deepEqual(db, fixture());
      assert.equal(store.write.mock.callCount(), 0);
    }
  }
});

test('valid new orders can be cancelled and restore stock and Khata', async t => {
  const db = fixture();
  const post = await setup(t, db);
  for (const status of [undefined, 'completed', 'pending']) {
    const response = await post('orders', {
      status, paymentMode: 'khata', customerId: 1, items: [{ id: 1, qty: 1 }]
    });
    assert.equal(response.status, 201);
    const order = await response.json();
    assert.equal(order.status, status || 'completed');
    assert.equal(db.products[0].stock, 3);
    assert.ok(db.customers[0].totalBilled > 0);
    assert.equal((await post('orders/' + order.id + '/cancel', {})).status, 200);
    assert.deepEqual(db.products, fixture().products);
    assert.deepEqual(db.customers, fixture().customers);
  }
});
