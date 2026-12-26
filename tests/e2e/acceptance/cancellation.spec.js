'use strict';

const { test, expect } = require('../fixtures/shopledger');
const { postWithCsrf, productOrder } = require('../characterization/helpers');

test('ACC-CAN-01: Manager can cancel a pending order and restore physical stock', async ({ signInAs, harness, api }) => {
  await signInAs('Manager');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const created = await postWithCsrf(api, '/api/orders', productOrder(4, { status: 'pending' }));
  expect(created.status()).toBe(201);
  const order = await created.json();
  expect(harness.businessStore.data.products[0].stock).toBe(16);

  const response = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});

  expect(response.status()).toBe(200);
  expect((await response.json()).status).toBe('cancelled');
  expect(harness.businessStore.data.products[0].stock).toBe(20);
});

test('ACC-CAN-02: Administrator can cancel an order and restore its stock', async ({ signInAs, harness, api }) => {
  await signInAs('Administrator');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const created = await postWithCsrf(api, '/api/orders', productOrder(2));
  expect(created.status()).toBe(201);
  const order = await created.json();
  expect(harness.businessStore.data.products[0].stock).toBe(18);

  const response = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});

  expect(response.status()).toBe(200);
  expect(harness.businessStore.data.products[0].stock).toBe(20);
});

test('ACC-CAN-03: duplicate product lines restore their full physical quantity once', async ({ signInAs, harness, api }) => {
  await signInAs('Manager');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const created = await postWithCsrf(api, '/api/orders', productOrder(undefined, {
    items: [{ id: product.id, qty: 2 }, { id: product.id, qty: 3 }]
  }));
  expect(created.status()).toBe(201);
  const order = await created.json();
  expect(harness.businessStore.data.products[0].stock).toBe(15);

  const first = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});
  const stockAfterFirst = harness.businessStore.data.products[0].stock;
  const second = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});

  expect(first.status()).toBe(200);
  expect(second.status()).toBe(400);
  expect(harness.businessStore.data.products[0].stock).toBe(20);
  expect(stockAfterFirst).toBe(20);
  expect(harness.businessStore.data.orders.find(item => item.id === order.id).status).toBe('cancelled');
});

test('ACC-CAN-04: Khata cancellation reverses its debit and restores stock exactly once', async ({ signInAs, harness, api }) => {
  await signInAs('Manager');
  const product = harness.businessStore.data.products[0];
  const customer = harness.businessStore.data.customers[0];
  product.stock = 20;
  product.reserved = 0;
  const initialBilled = customer.totalBilled;
  const created = await postWithCsrf(api, '/api/orders', productOrder(2, {
    paymentMode: 'khata',
    customerId: customer.id
  }));
  expect(created.status()).toBe(201);
  const order = await created.json();
  expect(harness.businessStore.data.products[0].stock).toBe(18);
  expect(harness.businessStore.data.customers[0].totalBilled).toBe(initialBilled + order.total);

  const first = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});
  const billedAfterFirst = harness.businessStore.data.customers[0].totalBilled;
  const second = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});

  expect(first.status()).toBe(200);
  expect(second.status()).toBe(400);
  expect(harness.businessStore.data.products[0].stock).toBe(20);
  expect(harness.businessStore.data.customers[0].totalBilled).toBe(initialBilled);
  expect(billedAfterFirst).toBe(initialBilled);
});

test('ACC-CAN-05: cancelled order remains in history and keeps its invoice available to staff', async ({ signInAs, harness, api }) => {
  await signInAs('Manager');
  const created = await postWithCsrf(api, '/api/orders', productOrder(1));
  expect(created.status()).toBe(201);
  const order = await created.json();

  const cancelled = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});
  const history = await api.get('/api/orders/' + order.id);
  const invoice = await api.get('/orders/' + order.id + '/invoice');

  expect(cancelled.status()).toBe(200);
  expect(history.status()).toBe(200);
  expect((await history.json()).status).toBe('cancelled');
  expect(invoice.status()).toBe(200);
  expect(await invoice.text()).toContain('Print Invoice');
  expect(harness.businessStore.data.orders.some(item => item.id === order.id)).toBe(true);
});
