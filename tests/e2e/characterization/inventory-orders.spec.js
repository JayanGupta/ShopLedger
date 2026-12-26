'use strict';

const { test, expect } = require('../fixtures/shopledger');
const { postWithCsrf, productOrder } = require('./helpers');

const inventoryBoundaries = [
  { id: 'CHAR-INV-01', stock: 20, qty: 19, status: 201, after: 1 },
  { id: 'CHAR-INV-02', stock: 20, qty: 20, status: 409, after: 20 },
  { id: 'CHAR-INV-03', stock: 20, qty: 21, status: 409, after: 20 },
  { id: 'CHAR-INV-04', stock: 1, qty: 1, status: 409, after: 1 },
  { id: 'CHAR-INV-05', stock: 0, qty: 1, status: 409, after: 0 }
];

for (const scenario of inventoryBoundaries) {
  test(scenario.id + ': current available-stock boundary is enforced by qty >= sellable', async ({ signInAs, harness, api }) => {
    await signInAs('Cashier');
    harness.businessStore.data.products[0].stock = scenario.stock;
    const response = await postWithCsrf(api, '/api/orders', productOrder(scenario.qty));
    expect(response.status()).toBe(scenario.status);
    expect(harness.businessStore.data.products[0].stock).toBe(scenario.after);
    expect(harness.businessStore.data.orders.length).toBe(scenario.status === 201 ? 3 : 2);
  });
}

test('CHAR-INV-06: duplicate product lines are validated independently and can oversell stock', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const response = await postWithCsrf(api, '/api/orders', productOrder(undefined, {
    items: [{ id: 1, qty: 11 }, { id: 1, qty: 11 }]
  }));
  expect(response.status()).toBe(201);
  expect(harness.businessStore.data.products[0].stock).toBe(-2);
  expect(harness.businessStore.data.orders.at(-1).items.map(item => item.qty)).toEqual([11, 11]);
});

test('CHAR-INV-07: decimal and malformed order quantities are parsed or defaulted to one', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const decimal = await postWithCsrf(api, '/api/orders', productOrder(undefined, { items: [{ id: 1, qty: '1.9' }] }));
  expect(decimal.status()).toBe(201);
  expect((await decimal.json()).items[0].qty).toBe(1);
  const malformed = await postWithCsrf(api, '/api/orders', productOrder(undefined, { items: [{ id: 1, qty: 'not-a-number' }] }));
  expect(malformed.status()).toBe(201);
  expect((await malformed.json()).items[0].qty).toBe(1);
  expect(harness.businessStore.data.products[0].stock).toBe(18);
});

test('CHAR-PROD-01: catalog search supports product text, SKU and HSN', async ({ signInAs, api }) => {
  await signInAs('Customer');
  for (const term of ['Demo', 'LOCAL-DEMO-1', '1006']) {
    const response = await api.get('/api/products?search=' + encodeURIComponent(term));
    expect(response.status()).toBe(200);
    expect((await response.json()).map(product => product.id)).toEqual([1]);
  }
});

test('CHAR-ORD-01: completed and pending orders are created and order filters return stored records', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const completed = await postWithCsrf(api, '/api/orders', productOrder(1, { status: 'completed' }));
  const pending = await postWithCsrf(api, '/api/orders', productOrder(1, { status: 'pending' }));
  expect(completed.status()).toBe(201);
  expect(pending.status()).toBe(201);
  expect((await api.get('/api/orders?status=pending')).status()).toBe(200);
  expect((await api.get('/api/orders?search=Walk-in')).status()).toBe(200);
  expect(harness.businessStore.data.orders.slice(-2).map(order => order.status)).toEqual(['completed', 'pending']);
});

test('CHAR-ORD-02: rejected empty, oversell, and invalid-coupon orders leave stock and order count unchanged', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const before = { stock: harness.businessStore.data.products[0].stock, orders: harness.businessStore.data.orders.length };
  expect((await postWithCsrf(api, '/api/orders', { items: [] })).status()).toBe(400);
  expect((await postWithCsrf(api, '/api/orders', productOrder(21))).status()).toBe(409);
  expect((await postWithCsrf(api, '/api/orders', productOrder(1, { coupon: 'NO-SUCH-COUPON' }))).status()).toBe(400);
  expect(harness.businessStore.data.products[0].stock).toBe(before.stock);
  expect(harness.businessStore.data.orders.length).toBe(before.orders);
});

test('CHAR-CAN-01: Manager cancellation marks the order but does not restore physical stock', async ({ signInAs, harness, api }) => {
  await signInAs('Manager');
  const created = await postWithCsrf(api, '/api/orders', productOrder(1));
  expect(created.status()).toBe(201);
  expect(harness.businessStore.data.products[0].stock).toBe(19);
  const order = await created.json();
  const cancelled = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', { reason: 'characterization' });
  expect(cancelled.status()).toBe(200);
  expect((await cancelled.json()).status).toBe('cancelled');
  expect(harness.businessStore.data.products[0].stock).toBe(19);
});

test('CHAR-CAN-02: Khata cancellation reverses the ledger debit but leaves the stock deduction', async ({ signInAs, harness, api }) => {
  await signInAs('Manager');
  const initialBilled = harness.businessStore.data.customers[0].totalBilled;
  const created = await postWithCsrf(api, '/api/orders', productOrder(1, { paymentMode: 'khata', customerId: 41 }));
  expect(created.status()).toBe(201);
  const order = await created.json();
  expect(harness.businessStore.data.customers[0].totalBilled).toBe(initialBilled + order.total);
  const cancelled = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', { reason: 'characterization' });
  expect(cancelled.status()).toBe(200);
  expect(harness.businessStore.data.customers[0].totalBilled).toBe(initialBilled);
  expect(harness.businessStore.data.products[0].stock).toBe(19);
});

test('CHAR-CAN-03: a second cancellation and an unknown order ID are rejected without another mutation', async ({ signInAs, harness, api }) => {
  await signInAs('Manager');
  const created = await postWithCsrf(api, '/api/orders', productOrder(1));
  const order = await created.json();
  const first = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});
  const stockAfterFirst = harness.businessStore.data.products[0].stock;
  const second = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});
  const missing = await postWithCsrf(api, '/api/orders/999999/cancel', {});
  expect(first.status()).toBe(200);
  expect(second.status()).toBe(400);
  expect(missing.status()).toBe(400);
  expect(harness.businessStore.data.products[0].stock).toBe(stockAfterFirst);
});

test('CHAR-CAN-04: completed and pending orders are both cancellable by Manager', async ({ signInAs, api }) => {
  await signInAs('Manager');
  for (const status of ['completed', 'pending']) {
    const created = await postWithCsrf(api, '/api/orders', productOrder(1, { status }));
    const order = await created.json();
    expect(created.status()).toBe(201);
    expect((await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {})).status()).toBe(200);
  }
});

test('CHAR-ORD-03: repeated order requests with the same Idempotency-Key create duplicate orders', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const payload = { items: [{ id: 1, qty: 1 }], paymentMode: 'cash' };
  const key = { 'Idempotency-Key': 'order-retry-1' };
  const before = harness.businessStore.data.orders.length;
  const first = await postWithCsrf(api, '/api/orders', payload, undefined, key);
  const second = await postWithCsrf(api, '/api/orders', payload, undefined, key);
  expect(first.status()).toBe(201);
  expect(second.status()).toBe(201);
  expect(harness.businessStore.data.orders.length).toBe(before + 2);
  expect(harness.businessStore.data.products[0].stock).toBe(18);
});

test('CHAR-TX-01: order write failure responds 500 after in-memory stock and order mutation', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const before = { stock: harness.businessStore.data.products[0].stock, orders: harness.businessStore.data.orders.length };
  harness.businessStore.write = () => { throw new Error('fake isolated write failure'); };
  const response = await postWithCsrf(api, '/api/orders', productOrder(1));
  expect(response.status()).toBe(500);
  expect(harness.businessStore.data.products[0].stock).toBe(before.stock - 1);
  expect(harness.businessStore.data.orders.length).toBe(before.orders + 1);
});

test('CHAR-TX-02: competing requests are serialized in this single-process harness', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  harness.businessStore.data.products[0].stock = 20;
  const token = await (await api.get('/auth/csrf')).json();
  const payload = productOrder(15);
  const responses = await Promise.all([
    postWithCsrf(api, '/api/orders', payload, token.csrfToken),
    postWithCsrf(api, '/api/orders', payload, token.csrfToken)
  ]);
  expect(responses.map(response => response.status()).sort()).toEqual([201, 409]);
  expect(harness.businessStore.data.products[0].stock).toBe(5);
  expect(harness.businessStore.data.orders).toHaveLength(3);
});

test('CHAR-TX-03: unique failures and invalid order IDs do not change inventory or order count', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const before = { stock: harness.businessStore.data.products[0].stock, orders: harness.businessStore.data.orders.length };
  const badProduct = await postWithCsrf(api, '/api/orders', productOrder(undefined, { items: [{ id: 99999, qty: 1 }] }));
  const badStatus = await postWithCsrf(api, '/api/orders', productOrder(1, { status: 'cancelled' }));
  expect(badProduct.status()).toBe(400);
  expect(badStatus.status()).toBe(400);
  expect(harness.businessStore.data.products[0].stock).toBe(before.stock);
  expect(harness.businessStore.data.orders.length).toBe(before.orders);
});

test('CHAR-AUTH-CSRF-01: authenticated order creation without a CSRF header is rejected', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const before = { stock: harness.businessStore.data.products[0].stock, orders: harness.businessStore.data.orders.length };
  const response = await api.post('/api/orders', { data: productOrder(1) });
  expect(response.status()).toBe(403);
  expect(harness.businessStore.data.products[0].stock).toBe(before.stock);
  expect(harness.businessStore.data.orders.length).toBe(before.orders);
});
