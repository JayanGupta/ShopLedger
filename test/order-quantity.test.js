'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const store = require('../lib/store');
const router = require('../routes/orders');

test('Order creation rejects invalid quantities before changing state', async () => {
  let db = {
    products: [{ id: 1, name: 'Rice', price: 100, hsn: '1006', stock: 10, reserved: 0 }],
    customers: [{ id: 1, name: 'Customer', totalBilled: 0, totalSettled: 0, openingBalance: 0 }],
    orders: [], auditLog: [], nextOrderId: 1
  };
  let writes = 0;
  const read = store.read;
  const write = store.write;
  store.read = () => structuredClone(db);
  store.write = value => { db = structuredClone(value); writes++; };
  const app = express();
  app.use(express.json());
  app.use('/api', router);
  const server = await new Promise(resolve => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  try {
    const url = 'http://127.0.0.1:' + server.address().port + '/api/orders';
    const post = body => fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    const before = structuredClone(db);
    for (const qty of [0, -1, 1.5, 'invalid', '2', null, undefined]) {
      const response = await post({ items: [{ id: 1, qty }], paymentMode: 'khata', customerId: 1 });
      assert.equal(response.status, 400, 'quantity ' + String(qty));
      assert.deepEqual(db, before);
      assert.equal(writes, 0);
    }
    const response = await post({ items: [{ id: 1, qty: 2 }], paymentMode: 'khata', customerId: 1 });
    assert.equal(response.status, 201);
    assert.equal(db.products[0].stock, 8);
    assert.equal(db.orders[0].items[0].qty, 2);
    assert.equal(db.customers[0].totalBilled, 210);
    assert.equal(writes, 1);
  } finally {
    await new Promise(resolve => server.close(resolve));
    store.read = read;
    store.write = write;
  }
});
