const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const store = require('../lib/store');
const app = require('../server');

test('order creation validates status before billing or reserving stock', async t => {
  const db = {
    products: [{ id: 1, price: 640, hsn: '1006', stock: 18, reserved: 2 }],
    customers: [{ id: 1, name: 'Customer', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01 }],
    orders: [], auditLog: [], nextOrderId: 1009
  };
  const before = structuredClone(db);
  t.mock.method(store, 'read', () => db);
  const write = t.mock.method(store, 'write', () => {});
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');

  async function place(status) {
    return fetch('http://127.0.0.1:' + server.address().port + '/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [{ id: 1, qty: 1 }], paymentMode: 'khata', customerId: 1, status
      })
    });
  }

  for (const status of ['cancelled', 'unknown', '', null, false, ['pending']]) {
    const response = await place(status);
    assert.equal(response.status, 400, JSON.stringify(status));
    assert.deepEqual(db, before);
    assert.equal(write.mock.callCount(), 0);
  }

  for (const status of ['pending', 'completed', undefined]) {
    const response = await place(status);
    assert.equal(response.status, 201);
    assert.equal((await response.json()).status, status ?? 'completed');
  }
  assert.equal(db.orders.length, 3);
  assert.equal(db.products[0].stock, 15);
  assert.equal(db.customers[0].balance, 3248.01);
  assert.equal(write.mock.callCount(), 3);
});
