'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const store = require('../lib/store');
const orderRouter = require('../routes/orders');

const postOrder = orderRouter.stack.find((layer) =>
  layer.route && layer.route.path === '/orders' && layer.route.methods.post
).route.stack[0].handle;

function invokePostOrder(body) {
  let statusCode = 200;
  let responseBody;
  const req = { body };
  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(value) {
      responseBody = value;
      return this;
    }
  };
  postOrder(req, res);
  return { statusCode, body: responseBody };
}

test('POST /orders rejects invalid quantities before changing stock, Khata, or order history', () => {
  const db = {
    nextOrderId: 1,
    products: [{ id: 1, sku: 'TEST-1', name: 'Test product', hsn: '1006', price: 100, stock: 5, reserved: 0 }],
    orders: [],
    customers: [{ id: 7, name: 'Test customer', creditLimit: 1000, totalBilled: 0, totalSettled: 0 }],
    settlements: [],
    auditLog: []
  };
  const originalRead = store.read;
  const originalWrite = store.write;
  const originalAppendAudit = store.appendAudit;
  let writes = 0;

  store.read = () => db;
  store.write = () => { writes++; };
  store.appendAudit = () => {};

  try {
    const before = structuredClone(db);
    for (const qty of [0, -1, 1.5, 'invalid']) {
      const result = invokePostOrder({
        items: [{ id: 1, qty }],
        paymentMode: 'khata',
        customerId: 7
      });
      assert.equal(result.statusCode, 400, `qty ${JSON.stringify(qty)}`);
      assert.deepEqual(db, before, `qty ${JSON.stringify(qty)} must not mutate the database`);
    }
    assert.equal(writes, 0);

    const valid = invokePostOrder({ items: [{ id: 1, qty: 2 }] });
    assert.equal(valid.statusCode, 201);
    assert.equal(db.products[0].stock, 3);
    assert.equal(db.orders.length, 1);
    assert.equal(db.orders[0].items[0].qty, 2);
    assert.equal(writes, 1);
  } finally {
    store.read = originalRead;
    store.write = originalWrite;
    store.appendAudit = originalAppendAudit;
  }
});
