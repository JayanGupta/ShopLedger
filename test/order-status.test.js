const test = require('node:test');
const assert = require('node:assert/strict');
const store = require('../lib/store');
const orderRouter = require('../routes/orders');
const reports = require('../lib/reports');

const postOrderHandler = orderRouter.stack.find(layer =>
  layer.route && layer.route.path === '/orders' && layer.route.methods.post
).route.stack[0].handle;
function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

function makeDb(products) {
  return {
    nextOrderId: 7401,
    nextSettlementId: 501,
    products: products || [{
      id: 1,
      sku: 'GRN-001',
      name: 'Indrayani Basmati Rice 5kg',
      category: 'Staples & Grains',
      unit: 'bag',
      hsn: '1006',
      price: 640,
      stock: 18,
      reserved: 2,
      reorderLevel: 10
    }],
    orders: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      phone: '98230 11420',
      type: 'Retail',
      gstin: '',
      creditLimit: 5000,
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [{
      id: 500,
      customerId: 1,
      customerName: 'Meera Joshi',
      date: '01/01/2022',
      amount: 1200,
      mode: 'cash',
      note: 'Existing settlement'
    }],
    auditLog: []
  };
}

function invoke(handler, body, params) {
  const response = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    }
  };
  handler({ body, params: params || {}, query: {} }, response);
  return response;
}

function withMemoryStore(callback, fixture) {
  const originalRead = store.read;
  const originalWrite = store.write;
  const originalAppendAudit = store.appendAudit;
  let memoryDb = copy(fixture || makeDb());
  let writeCount = 0;

  store.read = () => copy(memoryDb);
  store.write = db => {
    memoryDb = copy(db);
    writeCount++;
  };
  store.appendAudit = (db, action, details) => {
    db.auditLog.unshift({ action, details });
  };

  try {
    return callback({
      read: () => copy(memoryDb),
      writeCount: () => writeCount
    });
  } finally {
    store.read = originalRead;
    store.write = originalWrite;
    store.appendAudit = originalAppendAudit;
  }
}

function runCreate(body, fixture) {
  return withMemoryStore(memory => {
    const before = memory.read();
    const dashboardBefore = reports.getDashboardSummary(before);
    const response = invoke(postOrderHandler, body);
    const after = memory.read();
    return {
      response,
      before,
      after,
      dashboardBefore,
      dashboardAfter: reports.getDashboardSummary(after),
      writeCount: memory.writeCount()
    };
  }, fixture);
}

function assertNoOrderSideEffects(result) {
  assert.deepEqual(result.after.products, result.before.products);
  assert.deepEqual(result.after.customers, result.before.customers);
  assert.deepEqual(result.after.settlements, result.before.settlements);
  assert.deepEqual(result.after.orders, result.before.orders);
  assert.equal(result.after.nextOrderId, result.before.nextOrderId);
  assert.equal(result.dashboardAfter.grossRevenue, result.dashboardBefore.grossRevenue);
  assert.equal(result.response.body.id, undefined);
  assert.equal(result.writeCount, 0);
}

function orderPayload(status, includeStatus) {
  const body = {
    items: [{ id: 1, qty: 1 }],
    paymentMode: 'khata',
    customerId: 1
  };
  if (includeStatus) body.status = status;
  return body;
}

function assertCreatedEffects(state, expectedStatus, expectedRevenue) {
  assert.equal(state.products[0].stock, 17);
  assert.equal(state.products[0].reserved, 2);
  assert.equal(state.customers[0].balance, 1904.01);
  assert.equal(state.settlements.length, 1);
  assert.equal(state.orders.length, 1);
  assert.deepEqual(state.orders[0].status, expectedStatus);
  assert.equal(state.orders[0].total, 672);
  assert.equal(state.nextOrderId, 7402);
  assert.equal(reports.getDashboardSummary(state).grossRevenue, expectedRevenue);
}

const statusCases = [
  ['pending', 'pending', true],
  ['completed', 'completed', true],
  ['cancelled', 'cancelled', true],
  ['invalid string', 'invalid', true],
  ['empty string', '', true],
  ['null', null, true],
  ['omitted status', undefined, false],
  ['numeric status', 7, true],
  ['zero numeric status', 0, true],
  ['true boolean status', true, true],
  ['false boolean status', false, true],
  ['empty array status', [], true],
  ['array status', ['invalid'], true],
  ['object status', { invalid: true }, true],
  ['uppercase unsupported status', 'CANCELLED', true]
];

for (const [label, submitted, includeStatus] of statusCases) {
  const accepted = !includeStatus || submitted === 'pending' || submitted === 'completed';
  test((accepted ? 'CURRENT BEHAVIOUR: ' : 'Rejects unsupported initial status ') + label, () => {
    const result = runCreate(orderPayload(submitted, includeStatus));

    if (!accepted) {
      assert.equal(result.response.statusCode, 400);
      assert.match(result.response.body.error, /status/i);
      assertNoOrderSideEffects(result);
      return;
    }

    const expectedStored = includeStatus ? submitted : 'completed';
    assert.equal(result.response.statusCode, 201);
    assert.equal(result.before.products[0].stock, 18);
    assert.equal(result.before.products[0].reserved, 2);
    assert.equal(result.before.customers[0].balance, 1232.01);
    assert.equal(result.before.settlements.length, 1);
    assert.equal(result.before.orders.length, 0);
    assert.equal(result.dashboardBefore.grossRevenue, 0);
    assertCreatedEffects(result.after, expectedStored, 672);
    assert.deepEqual(result.after.settlements, result.before.settlements);
    assert.equal(result.writeCount, 1);
  });
}

test('Rejecting cancelled status leaves no generated order ID to cancel', () => {
  const result = runCreate(orderPayload('cancelled', true));
  assert.equal(result.response.statusCode, 400);
  assert.equal(result.response.body.id, undefined);
  assertNoOrderSideEffects(result);
});

for (const status of ['cancelled', 'invalid', '', null, 7, 0, true, false, [], ['bad'], {}, 'CANCELLED']) {
  test('Rejects unsupported initial status ' + JSON.stringify(status) + ' without side effects', () => {
    const result = runCreate(orderPayload(status, true));

    assert.equal(result.response.statusCode, 400);
    assert.match(result.response.body.error, /status/i);
    assertNoOrderSideEffects(result);
  });
}

test('Rejects cancelled status for cash orders without side effects', () => {
  const body = orderPayload('cancelled', true);
  body.paymentMode = 'cash';
  const result = runCreate(body);

  assert.equal(result.response.statusCode, 400);
  assertNoOrderSideEffects(result);
});

test('Rejects an invalid status on multiple valid order lines without partial side effects', () => {
  const fixture = makeDb();
  fixture.products.push({
    id: 2,
    sku: 'SKU-2',
    name: 'Second Test Product',
    hsn: '1006',
    price: 640,
    stock: 18,
    reserved: 2,
    reorderLevel: 10
  });
  const body = orderPayload('cancelled', true);
  body.items.push({ id: 2, qty: 1 });
  const result = runCreate(body, fixture);

  assert.equal(result.response.statusCode, 400);
  assertNoOrderSideEffects(result);
});

for (const [label, status, includeStatus] of [
  ['pending', 'pending', true],
  ['completed', 'completed', true],
  ['omitted', undefined, false]
]) {
  test('Accepts valid initial status ' + label + ' and preserves existing billing', () => {
    const result = runCreate(orderPayload(status, includeStatus));
    const expectedStatus = label === 'omitted' ? 'completed' : status;

    assert.equal(result.response.statusCode, 201);
    assert.equal(result.after.orders.length, 1);
    assert.equal(result.after.orders[0].status, expectedStatus);
    assert.equal(result.after.orders[0].total, 672);
    assert.equal(result.after.products[0].stock, 17);
    assert.equal(result.after.products[0].reserved, 2);
    assert.equal(result.after.customers[0].balance, 1904.01);
    assert.deepEqual(result.after.settlements, result.before.settlements);
    assert.equal(result.after.nextOrderId, result.before.nextOrderId + 1);
    assert.equal(result.dashboardAfter.grossRevenue, 672);
    assert.equal(result.dashboardAfter.pendingCount, expectedStatus === 'pending' ? 1 : 0);
    assert.equal(result.writeCount, 1);
  });
}
