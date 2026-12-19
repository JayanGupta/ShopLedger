const { test, before, beforeEach, after } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const store = require('../lib/store');
const app = require('../server');

let server;
let url;
let db;
let writes;

beforeEach(t => {
  // Exercise the real Express route with synthetic data only.
  t.mock.method(store, 'read', () => db);
  t.mock.method(store, 'write', () => { writes++; });
});

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + server.address().port + '/api/orders';
});

after(() => new Promise(resolve => server.close(resolve)));

function reset() {
  writes = 0;
  db = {
    products: [{ id: 1, stock: 8, reserved: 1, name: 'Rice', price: 100, hsn: '1006' }],
    customers: [{ id: 2, totalBilled: 100, totalSettled: 0, balance: 100 }],
    orders: [], nextOrderId: 10, auditLog: []
  };
}

async function post(items) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, paymentMode: 'khata', customerId: 2 })
  });
  return { status: response.status, body: await response.json() };
}

for (const qty of [0, -1, 1.5, 'invalid', '2x', '1.5', '', null, true, [2], undefined]) {
  test('POST /api/orders rejects qty ' + JSON.stringify(qty) + ' before any mutation', async () => {
    reset();
    const original = structuredClone(db);
    const result = await post([{ id: 1, qty: 1 }, { id: 1, qty }]);
    assert.equal(result.status, 400);
    assert.deepEqual(db, original);
    assert.equal(writes, 0);
  });
}

test('POST /api/orders deducts exactly the whole quantities submitted', async () => {
  reset();
  const result = await post([{ id: 1, qty: 2 }, { id: 1, qty: '3' }]);
  assert.equal(result.status, 201);
  assert.deepEqual(result.body.items.map(item => item.qty), [2, 3]);
  assert.equal(db.products[0].stock, 3);
  assert.equal(db.products[0].reserved, 1);
  assert.equal(db.customers[0].balance, 625);
  assert.equal(db.orders.length, 1);
  assert.equal(writes, 1);
});
