const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { once } = require('node:events');
const store = require('../lib/store');
const router = require('../routes/orders');

async function setup(t) {
  const db = {
    products: [{ id: 1, sku: 'A', name: 'Rice', hsn: '1006', price: 100, stock: 10, reserved: 2 }],
    customers: [{ id: 1, name: 'Meera', creditLimit: 2000, totalBilled: 300, totalSettled: 100, balance: 200 }],
    orders: [], auditLog: [], nextOrderId: 1009
  };
  t.mock.method(store, 'read', () => db);
  const write = t.mock.method(store, 'write', () => {});
  const app = express();
  app.use(express.json(), router);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  async function post(path, body) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    return { code: response.status, data: await response.json() };
  }
  return { db, post, write };
}

function checkState(db, write, stock, debit, actions) {
  assert.equal(db.products[0].stock, stock);
  assert.equal(db.products[0].reserved, 2);
  assert.equal(db.customers[0].totalBilled, 300 + debit);
  assert.equal(db.customers[0].balance, 200 + debit);
  assert.equal(db.orders.length, 1);
  assert.equal(db.nextOrderId, 1010);
  assert.deepEqual(db.auditLog.map(entry => entry.action), actions);
  assert.equal(write.mock.callCount(), actions.length);
}

for (const paymentMode of ['cash', 'khata']) {
  function order(status) {
    const body = { items: [{ id: 1, qty: 1 }], paymentMode, status };
    if (paymentMode === 'khata') body.customerId = 1;
    return body;
  }

  for (const status of [undefined, 'completed', 'pending']) {
    test(paymentMode + ' create and cancel ' + (status || 'omitted'), async t => {
      const { db, post, write } = await setup(t);
      const created = await post('/orders', order(status));
      assert.equal(created.code, 201);
      assert.equal(created.data.status, status || 'completed');
      assert.equal(created.data.id, 1009);
      assert.deepEqual(created.data, db.orders[0]);
      checkState(db, write, 9, paymentMode === 'khata' ? 105 : 0, ['ORDER_CREATED']);

      const cancelled = await post('/orders/1009/cancel', {});
      assert.equal(cancelled.code, 200);
      assert.equal(cancelled.data.status, 'cancelled');
      checkState(db, write, 10, 0, ['ORDER_CANCELLED', 'ORDER_CREATED']);
      const once = structuredClone(db);
      assert.equal((await post('/orders/1009/cancel', {})).code, 400);
      assert.deepEqual(db, once);
      assert.equal(write.mock.callCount(), 2);
    });
  }

  for (const status of ['cancelled', 'unknown', '', null, 0, 1, ['pending'], {}, true, false]) {
    test(paymentMode + ' rejects ' + JSON.stringify(status), async t => {
      const { db, post, write } = await setup(t);
      const before = structuredClone(db);
      const result = await post('/orders', order(status));
      assert.equal(result.code, 400);
      assert.match(result.data.error, /status/i);
      assert.equal(store.read.mock.callCount(), 0);
      assert.deepEqual(db, before);
      assert.equal(write.mock.callCount(), 0);
    });
  }
}

test('split excess cannot charge Khata or reserve inventory', async t => {
  const { db, post, write } = await setup(t);
  const before = structuredClone(db);
  const result = await post('/orders', {
    items: [{ id: 1, qty: 4 }, { id: 1, qty: 5 }], paymentMode: 'khata', customerId: 1
  });
  assert.equal(result.code, 409);
  assert.deepEqual(db, before);
  assert.equal(write.mock.callCount(), 0);
});

test('credit limit rejection leaves stock, ledger and audit unchanged', async t => {
  const { db, post, write } = await setup(t);
  db.customers[0].creditLimit = 250;
  const before = structuredClone(db);
  const result = await post('/orders', {
    items: [{ id: 1, qty: 1 }], paymentMode: 'khata', customerId: 1
  });
  assert.equal(result.code, 409);
  assert.match(result.data.error, /credit limit/i);
  assert.deepEqual(db, before);
  assert.equal(write.mock.callCount(), 0);
});
