const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const app = require('../server');
const store = require('../lib/store');

async function checkout(t) {
  const db = {
    products: [{ id: 1, name: 'Rice', hsn: '1006', price: 100, stock: 4, reserved: 1 }],
    orders: [], nextOrderId: 1, auditLog: []
  };
  t.mock.method(store, 'read', () => db);
  const write = t.mock.method(store, 'write', () => {});
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');

  async function place(items) {
    const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items })
    });
    return { status: response.status, body: await response.json() };
  }
  return { db, place, write };
}

test('POST /api/orders rejects zero, missing and invalid quantities with HTTP 400', async t => {
  const { db, place, write } = await checkout(t);
  const before = structuredClone(db);
  for (const qty of [
    0, '0', -1, '-2', 1.5, '1.5', '2abc', '1e2', '0x10', '', ' ', 'abc',
    null, undefined, true, false, [2], {}, Number.MAX_SAFE_INTEGER + 1
  ]) {
    const result = await place([{ id: 1, qty }]);
    assert.equal(result.status, 400, 'qty = ' + JSON.stringify(qty));
    assert.match(result.body.error, /quantity/i);
  }
  assert.deepEqual(db, before);
  assert.equal(write.mock.callCount(), 0);
});

test('An invalid second line rejects the entire order before any changes', async t => {
  const { db, place, write } = await checkout(t);
  const before = structuredClone(db);
  const result = await place([{ id: 1, qty: 1 }, { id: 1, qty: '2abc' }]);
  assert.equal(result.status, 400);
  assert.deepEqual(db, before);
  assert.equal(write.mock.callCount(), 0);
});

test('Positive integers and digit strings retain their quantities and stock limits', async t => {
  const { db, place, write } = await checkout(t);
  const result = await place([{ id: 1, qty: 1 }, { id: 1, qty: '2' }]);
  assert.equal(result.status, 201);
  assert.deepEqual(result.body.items.map(item => item.qty), [1, 2]);
  assert.equal(result.body.subtotal, 300);
  assert.equal(db.products[0].stock, 1);
  assert.equal((await place([{ id: 1, qty: 1 }])).status, 409);
  assert.equal(write.mock.callCount(), 1);
});
