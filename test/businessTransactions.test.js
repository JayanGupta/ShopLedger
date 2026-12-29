'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const express = require('express');
const createOrderRouter = require('../routes/orders').createRouter;
const createCustomerRouter = require('../routes/customers').createRouter;

function makeDatabase() {
  return {
    nextOrderId: 203,
    nextSettlementId: 2,
    products: [{ id: 1, sku: 'FAKE-1', name: 'Fake Rice', hsn: '1006', price: 100, stock: 20, reserved: 0 }],
    customers: [{ id: 41, name: 'Fake Customer', openingBalance: 0, totalBilled: 0, totalSettled: 0, creditLimit: 5000 }],
    orders: [],
    settlements: [],
    auditLog: []
  };
}

function makeStore(initial, shouldFailWrite) {
  const store = { data: initial, reads: 0, writeAttempts: 0, successfulWrites: 0 };
  store.read = function () { store.reads += 1; return store.data; };
  store.write = function (candidate) {
    store.writeAttempts += 1;
    if (shouldFailWrite && shouldFailWrite()) throw new Error('injected persistence failure');
    store.data = candidate;
    store.successfulWrites += 1;
  };
  store.appendAudit = function (db, action, details) {
    db.auditLog.unshift({ action: action, details: details });
  };
  return store;
}

async function startApp(options) {
  options = options || {};
  const app = express();
  app.use(express.json());
  app.use(function (req, res, next) {
    req.auth = { subject: 'fake-business-transaction-test', roles: options.roles || ['Manager', 'Finance', 'Cashier'] };
    next();
  });
  const routeOptions = { store: options.store, csrfProtection(req, res, next) { next(); } };
  app.use('/api', createOrderRouter(routeOptions));
  app.use('/api', createCustomerRouter(routeOptions));
  app.use(function (error, req, res, next) {
    if (res.headersSent) return next(error);
    return res.status(500).json({ error: 'Request failed' });
  });

  const server = http.createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {
    store: options.store,
    baseUrl: 'http://127.0.0.1:' + server.address().port,
    close: () => new Promise(resolve => server.close(resolve))
  };
}

let idempotencySequence = 0;
async function post(context, path, body) {
  idempotencySequence += 1;
  return fetch(context.baseUrl + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'Idempotency-Key': 'tx-test-' + idempotencySequence },
    body: JSON.stringify(body)
  });
}

function orderBody(options) {
  options = options || {};
  return {
    items: options.items || [{ id: 1, qty: options.qty || 1 }],
    paymentMode: options.paymentMode || 'cash',
    customerId: options.customerId,
    status: options.status
  };
}

test('REG-TX-01: order creation write failure leaves original stock, Khata, orders, IDs, and audit unchanged', async t => {
  const store = makeStore(makeDatabase(), () => true);
  const original = structuredClone(store.data);
  const context = await startApp({ store });
  t.after(context.close);

  const response = await post(context, '/api/orders', orderBody({ qty: 2, paymentMode: 'khata', customerId: 41 }));

  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Request failed' });
  assert.deepEqual(store.data, original);
  assert.equal(store.writeAttempts, 1);
  assert.equal(store.successfulWrites, 0);
});

test('REG-TX-02: cancellation write failure leaves original stock, order, Khata, and audit unchanged', async t => {
  const initial = makeDatabase();
  initial.products[0].stock = 19;
  initial.customers[0].totalBilled = 105;
  initial.orders.push({ id: 201, status: 'completed', paymentMode: 'khata', customerId: 41, total: 105, items: [{ id: 1, qty: 1 }] });
  const store = makeStore(initial, () => true);
  const original = structuredClone(store.data);
  const context = await startApp({ store, roles: ['Manager'] });
  t.after(context.close);

  const response = await post(context, '/api/orders/201/cancel', {});

  assert.equal(response.status, 500);
  assert.deepEqual(store.data, original);
  assert.equal(store.writeAttempts, 1);
  assert.equal(store.successfulWrites, 0);
});

test('REG-TX-03: settlement write failure leaves original customer, receipt IDs, settlements, and audit unchanged', async t => {
  const initial = makeDatabase();
  initial.customers[0].totalBilled = 100;
  const store = makeStore(initial, () => true);
  const original = structuredClone(store.data);
  const context = await startApp({ store, roles: ['Finance'] });
  t.after(context.close);

  const response = await post(context, '/api/customers/41/settle', { amount: 12.5, mode: 'upi' });

  assert.equal(response.status, 500);
  assert.deepEqual(store.data, original);
  assert.equal(store.writeAttempts, 1);
  assert.equal(store.successfulWrites, 0);
});

test('ACC-TX-01: successful Khata order commits inventory, ledger, order ID, order, and audit together', async t => {
  const store = makeStore(makeDatabase());
  const context = await startApp({ store });
  t.after(context.close);

  const response = await post(context, '/api/orders', orderBody({ qty: 2, paymentMode: 'khata', customerId: 41 }));
  const order = await response.json();

  assert.equal(response.status, 201);
  assert.equal(store.data.products[0].stock, 18);
  assert.equal(store.data.customers[0].totalBilled, order.total);
  assert.equal(order.id, 203);
  assert.equal(store.data.nextOrderId, 204);
  assert.equal(store.data.orders.length, 1);
  assert.equal(store.data.auditLog[0].action, 'ORDER_CREATED');
  assert.equal(store.successfulWrites, 1);
});

test('ACC-TX-02: successful cancellation commits restored stock, order status, Khata reversal, and audit together', async t => {
  const initial = makeDatabase();
  initial.products[0].stock = 18;
  initial.customers[0].totalBilled = 210;
  initial.orders.push({ id: 203, status: 'pending', paymentMode: 'khata', customerId: 41, total: 210, items: [{ id: 1, qty: 2 }] });
  const store = makeStore(initial);
  const context = await startApp({ store, roles: ['Manager'] });
  t.after(context.close);

  const response = await post(context, '/api/orders/203/cancel', {});

  assert.equal(response.status, 200);
  assert.equal(store.data.products[0].stock, 20);
  assert.equal(store.data.customers[0].totalBilled, 0);
  assert.equal(store.data.orders[0].status, 'cancelled');
  assert.equal(store.data.auditLog[0].action, 'ORDER_CANCELLED');
  assert.equal(store.successfulWrites, 1);
});

test('ACC-TX-03: successful settlement commits customer totals, receipt ID, receipt, and audit together', async t => {
  const initial = makeDatabase();
  initial.customers[0].totalBilled = 100;
  const store = makeStore(initial);
  const context = await startApp({ store, roles: ['Finance'] });
  t.after(context.close);

  const response = await post(context, '/api/customers/41/settle', { amount: 12.5, mode: 'neft' });
  const result = await response.json();

  assert.equal(response.status, 201);
  assert.equal(result.customer.totalSettled, 12.5);
  assert.equal(result.customer.balance, 87.5);
  assert.equal(result.settlement.id, 2);
  assert.equal(typeof result.settlement.amount, 'number');
  assert.equal(store.data.settlements.length, 1);
  assert.equal(store.data.nextSettlementId, 3);
  assert.equal(store.data.auditLog[0].action, 'KHATA_SETTLEMENT');
  assert.equal(store.successfulWrites, 1);
});

test('REG-TX-CONC-01: same-process competing orders serialize against the latest committed stock', async t => {
  const initial = makeDatabase();
  initial.products[0].stock = 10;
  const store = makeStore(initial);
  const context = await startApp({ store, roles: ['Cashier'] });
  t.after(context.close);

  const responses = await Promise.all([
    post(context, '/api/orders', orderBody({ qty: 6 })),
    post(context, '/api/orders', orderBody({ qty: 6 }))
  ]);

  assert.deepEqual(responses.map(response => response.status).sort(), [201, 409]);
  assert.equal(store.data.products[0].stock, 4);
  assert.equal(store.data.orders.length, 1);
});
