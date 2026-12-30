const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const store = require('../lib/store');

async function setup(t) {
  const db = {
    products: [{ id: 1, name: 'Rice', price: 100, hsn: '1006', stock: 18 }],
    customers: [{ id: 1, name: 'Meera', totalBilled: 0, balance: 0 }],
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
  const submit = items => fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, paymentMode: 'khata', customerId: 1 })
  });
  return { db, write, submit };
}

for (const qty of [0, -1, 1.5, 'invalid']) {
  test('rejects quantity ' + JSON.stringify(qty) + ' without billing or saving', async t => {
    const { db, write, submit } = await setup(t);
    const before = structuredClone(db);
    const response = await submit([{ id: 1, qty }]);
    assert.equal(response.status, 400);
    assert.deepEqual(db, before);
    assert.equal(write.mock.callCount(), 0);
  });
}

test('an invalid second line leaves the entire order unchanged', async t => {
  const { db, write, submit } = await setup(t);
  const before = structuredClone(db);
  for (const qty of [undefined, null, true, [2], '', '0', '2.5', '2abc', '1e2', 2 ** 53]) {
    const response = await submit([{ id: 1, qty: 1 }, { id: 1, qty }]);
    assert.equal(response.status, 400, JSON.stringify(qty));
    assert.deepEqual(db, before);
    assert.equal(write.mock.callCount(), 0);
  }
});

test('whole quantities are saved as numbers and deduct exactly the units billed', async t => {
  const { db, write, submit } = await setup(t);
  for (const qty of [3, '2']) {
    const response = await submit([{ id: 1, qty }]);
    assert.equal(response.status, 201);
    assert.equal((await response.json()).items[0].qty, Number(qty));
  }
  assert.deepEqual(db.orders.map(order => order.items[0].qty), [3, 2]);
  assert.equal(db.products[0].stock, 13);
  assert.equal(db.customers[0].balance, 525);
  assert.equal(write.mock.callCount(), 2);
});
