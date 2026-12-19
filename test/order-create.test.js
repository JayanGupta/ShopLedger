const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { runInNewContext } = require('node:vm');

const routePath = require.resolve('../routes/orders');
const loadDependency = createRequire(routePath);
const routeSource = readFileSync(routePath, 'utf8');

function createKhataOrder(status) {
  const db = {
    products: [{ id: 1, name: 'Notebook', stock: 3, reserved: 1, price: 50 }],
    customers: [{ id: 1, name: 'Customer', totalBilled: 20, balance: 20 }],
    orders: [],
    nextOrderId: 1,
    auditLog: []
  };
  const before = structuredClone(db);
  let writes = 0;
  let createOrder;
  const router = {
    get() {},
    post(path, handler) {
      if (path === '/orders') createOrder = handler;
    }
  };
  const store = {
    read: () => db,
    appendAudit(data, action) { data.auditLog.push(action); },
    write() { writes++; }
  };

  runInNewContext(routeSource, {
    module: {},
    require(name) {
      if (name === 'express') return { Router: () => router };
      if (name === '../lib/store') return store;
      return loadDependency(name);
    }
  }, { filename: routePath });

  const response = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; }
  };
  createOrder({
    body: { status, items: [{ id: 1, qty: 1 }], paymentMode: 'khata', customerId: 1 }
  }, response);

  return { db, before, writes, response };
}

test('order creation rejects cancelled status without changing stock or Khata', () => {
  const { db, before, writes, response } = createKhataOrder('cancelled');

  assert.deepEqual({
    status: response.statusCode,
    stock: db.products[0].stock,
    balance: db.customers[0].balance,
    orders: db.orders.length,
    writes
  }, { status: 400, stock: 3, balance: 20, orders: 0, writes: 0 });
  assert.deepEqual(db, before);
  assert.match(response.body.error, /cancelled/i);
});

test('pending, completed, and default orders still reserve stock and charge Khata', () => {
  for (const status of ['pending', 'completed', undefined]) {
    const { db, writes, response } = createKhataOrder(status);

    assert.equal(response.statusCode, 201);
    assert.equal(db.orders[0].status, status || 'completed');
    assert.equal(db.products[0].stock, 2);
    assert.equal(db.products[0].reserved, 1);
    assert.equal(db.customers[0].totalBilled, 20 + db.orders[0].total);
    assert.equal(db.customers[0].balance, db.customers[0].totalBilled);
    assert.equal(writes, 1);
  }
});
