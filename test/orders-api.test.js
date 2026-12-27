const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const store = require('../lib/store');
let db;
let writes;
store.read = () => db;
store.write = () => { writes++; };
store.appendAudit = () => {};
const router = require('../routes/orders');

function reset() {
  db = { products: [{ id: 1, name: 'Rice', sku: 'RICE', hsn: '1006', price: 100, stock: 10, reserved: 0 }],
    orders: [], customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 0, totalSettled: 0, creditLimit: 10000 }],
    nextOrderId: 1001, auditLog: [] };
  writes = 0;
}

async function exercise(run) {
  const app = express();
  app.use(express.json());
  app.use('/api', router);
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  const post = body => fetch('http://127.0.0.1:' + server.address().port + '/api/orders', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
  });
  try { await run(post); } finally { await new Promise(resolve => server.close(resolve)); }
}

test('Invalid quantities are rejected before stock or Khata changes', async () => {
  await exercise(async post => {
    for (const qty of [0, -1, 1.5, 'invalid', undefined, null, '', '0x2', '1e2', true, [], 9007199254740992]) {
      reset();
      const response = await post({ items: [{ id: 1, qty }], paymentMode: 'khata', customerId: 1 });
      assert.equal(response.status, 400, String(qty));
      assert.equal(db.products[0].stock, 10);
      assert.equal(db.customers[0].totalBilled, 0);
      assert.equal(db.orders.length, 0);
      assert.equal(writes, 0);
    }
  });
});

test('Valid whole quantity deducts exactly the requested stock', async () => {
  await exercise(async post => {
    reset();
    const response = await post({ items: [{ id: 1, qty: 2 }] });
    assert.equal(response.status, 201);
    assert.equal(db.products[0].stock, 8);
    assert.equal(db.orders[0].items[0].qty, 2);
    assert.equal(writes, 1);
  });
});

test('Malformed item collections return 400', async () => {
  await exercise(async post => {
    for (const items of [null, {}, [null], ['invalid'], [{ id: { toString: null }, qty: 1 }]]) {
      reset();
      assert.equal((await post({ items })).status, 400);
      assert.equal(writes, 0);
    }
  });
});

test('A malformed second quantity rejects the entire credit sale', async () => {
  await exercise(async post => {
    for (const qty of [{ toString: null }, '1.5', false, null, '3x']) {
      reset();
      const before = structuredClone(db);
      const response = await post({
        items: [{ id: 1, qty: 1 }, { id: 1, qty }], paymentMode: 'khata', customerId: 1
      });
      assert.equal(response.status, 400);
      assert.match((await response.json()).error, /quantity/i);
      assert.deepEqual(db, before);
      assert.equal(writes, 0);
    }
  });
});

test('Decimal digit strings remain compatible and excess stock still returns 409', async () => {
  await exercise(async post => {
    reset();
    assert.equal((await post({ items: [{ id: 1, qty: ' 02 ' }] })).status, 201);
    assert.equal(db.products[0].stock, 8);
    assert.equal((await post({ items: [{ id: 1, qty: 11 }] })).status, 409);
    assert.equal(writes, 1);
  });
});
