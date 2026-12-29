const test = require('node:test');
const assert = require('node:assert/strict');
const store = require('../lib/store');
const orderRouter = require('../routes/orders');

const postOrderHandler = orderRouter.stack.find(layer =>
  layer.route && layer.route.path === '/orders' && layer.route.methods.post
).route.stack[0].handle;

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

function makeProduct(id, price) {
  return {
    id,
    sku: 'SKU-' + id,
    name: 'Test Product ' + id,
    hsn: '1006',
    price: price || 100,
    stock: 10,
    reserved: 2
  };
}

function makeDb(products) {
  return {
    nextOrderId: 1001,
    nextSettlementId: 501,
    products: products || [makeProduct(1)],
    orders: [],
    customers: [{
      id: 1,
      name: 'Khata Customer',
      creditLimit: 5000,
      openingBalance: 0,
      totalBilled: 0,
      totalSettled: 0,
      balance: 0
    }],
    settlements: [],
    auditLog: []
  };
}

function submitOrder(body, products) {
  const initialDb = makeDb(products);
  let writtenDb = null;
  let writeCount = 0;
  const originalRead = store.read;
  const originalWrite = store.write;
  const originalAppendAudit = store.appendAudit;

  store.read = () => copy(initialDb);
  store.write = db => {
    writeCount++;
    writtenDb = copy(db);
  };
  store.appendAudit = () => {};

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

  try {
    postOrderHandler({ body, params: {}, query: {} }, response);
  } finally {
    store.read = originalRead;
    store.write = originalWrite;
    store.appendAudit = originalAppendAudit;
  }

  return {
    status: response.statusCode,
    body: response.body,
    submittedItems: body.items,
    before: initialDb,
    after: writtenDb || copy(initialDb),
    writeCount
  };
}

function khataPayload(items) {
  return {
    items,
    customerId: 1,
    paymentMode: 'khata'
  };
}

function assertSingleLineResult(result, submittedQty, status, storedQty, stockAfter, orderCount, balanceAfter) {
  assert.equal(result.submittedItems[0].qty, submittedQty);
  assert.equal(result.status, status);
  assert.equal(result.before.products[0].stock, 10);
  assert.equal(result.before.products[0].reserved, 2);
  assert.equal(result.after.products[0].stock, stockAfter);
  assert.equal(result.after.products[0].reserved, 2);
  assert.equal(result.before.orders.length, 0);
  assert.equal(result.after.orders.length, orderCount);
  assert.equal(result.before.customers[0].balance, 0);
  assert.equal(result.after.customers[0].balance, balanceAfter);
  assert.equal(result.before.settlements.length, 0);
  assert.equal(result.after.settlements.length, 0);
  assert.equal(result.writeCount, orderCount ? 1 : 0);
  if (orderCount) assert.equal(result.after.orders[0].items[0].qty, storedQty);
}

for (const qty of [0, -1, 1.5, 'invalid']) {
  test('Invalid quantity ' + JSON.stringify(qty) + ' is rejected without side effects', () => {
    const result = submitOrder(khataPayload([{ id: 1, qty }]));
    assert.equal(result.submittedItems[0].qty, qty);
    assert.equal(result.status, 400);
    assert.match(result.body.error, /positive integer/i);
    assertSingleLineResult(result, qty, 400, undefined, 10, 0, 0);
  });
}

test('CURRENT BEHAVIOUR: quantity 1 saves and charges for one item', () => {
  const result = submitOrder(khataPayload([{ id: 1, qty: 1 }]));
  assertSingleLineResult(result, 1, 201, 1, 9, 1, 105);
});

test('CURRENT BEHAVIOUR: quantity 2 saves and charges for two items', () => {
  const result = submitOrder(khataPayload([{ id: 1, qty: 2 }]));
  assertSingleLineResult(result, 2, 201, 2, 8, 1, 210);
});

test('Mixed valid and invalid lines are rejected without partial side effects', () => {
  const result = submitOrder(
    khataPayload([{ id: 1, qty: 2 }, { id: 2, qty: 0 }]),
    [makeProduct(1), makeProduct(2)]
  );

  assert.equal(result.status, 400);
  assert.match(result.body.error, /positive integer/i);
  assert.deepEqual(result.submittedItems.map(item => item.qty), [2, 0]);
  assert.equal(result.before.orders.length, 0);
  assert.equal(result.after.orders.length, 0);
  assert.deepEqual(result.after.products.map(item => item.stock), [10, 10]);
  assert.deepEqual(result.after.products.map(item => item.reserved), [2, 2]);
  assert.equal(result.after.customers[0].balance, 0);
  assert.equal(result.after.settlements.length, 0);
  assert.equal(result.writeCount, 0);
});
function assertNoOrderSideEffects(result, submittedItems) {
  assert.deepEqual(result.submittedItems, submittedItems);
  assert.deepEqual(result.before.products.map(item => [item.stock, item.reserved]), submittedItems.map(() => [10, 2]));
  assert.deepEqual(result.after.products.map(item => [item.stock, item.reserved]), result.before.products.map(item => [item.stock, item.reserved]));
  assert.equal(result.before.orders.length, 0);
  assert.equal(result.after.orders.length, 0);
  assert.equal(result.before.customers[0].balance, 0);
  assert.equal(result.after.customers[0].balance, 0);
  assert.equal(result.before.settlements.length, 0);
  assert.equal(result.after.settlements.length, 0);
  assert.equal(result.writeCount, 0);
}

for (const qty of [0, -1, 1.5, 'invalid']) {
  test('Rejects invalid quantity ' + JSON.stringify(qty) + ' without side effects', () => {
    const submittedItems = [{ id: 1, qty }];
    const result = submitOrder(khataPayload(submittedItems));

    assert.equal(result.status, 400);
    assert.match(result.body.error, /positive integer/i);
    assertNoOrderSideEffects(result, submittedItems);
  });
}

for (const qty of [1, 2]) {
  test('Accepts valid whole quantity ' + qty + ' and deducts exactly that amount', () => {
    const submittedItems = [{ id: 1, qty }];
    const result = submitOrder(khataPayload(submittedItems));

    assert.equal(result.status, 201);
    assert.equal(result.after.orders[0].items[0].qty, qty);
    assert.equal(result.before.products[0].stock - result.after.products[0].stock, qty);
    assert.equal(result.after.products[0].reserved, result.before.products[0].reserved);
    assert.equal(result.after.orders.length, 1);
    assert.equal(result.after.customers[0].balance, qty * 105);
    assert.equal(result.after.settlements.length, 0);
    assert.equal(result.writeCount, 1);
  });
}

test('Rejects a mixed valid and invalid line request without partial side effects', () => {
  const submittedItems = [{ id: 1, qty: 2 }, { id: 2, qty: 0 }];
  const result = submitOrder(
    khataPayload(submittedItems),
    [makeProduct(1), makeProduct(2)]
  );

  assert.equal(result.status, 400);
  assert.match(result.body.error, /positive integer/i);
  assertNoOrderSideEffects(result, submittedItems);
});

test('Still rejects a valid whole quantity above sellable stock', () => {
  const submittedItems = [{ id: 1, qty: 9 }];
  const result = submitOrder(khataPayload(submittedItems));

  assert.equal(result.status, 409);
  assertNoOrderSideEffects(result, submittedItems);
});

test('Accepts an integer quantity supplied as a numeric string', () => {
  const result = submitOrder(khataPayload([{ id: 1, qty: '2' }]));

  assert.equal(result.status, 201);
  assert.equal(result.after.orders[0].items[0].qty, 2);
  assert.equal(result.before.products[0].stock - result.after.products[0].stock, 2);
  assert.equal(result.after.customers[0].balance, 210);
  assert.equal(result.writeCount, 1);
});