'use strict';

const { test, expect } = require('../fixtures/shopledger');
const { postWithCsrf, productOrder } = require('../characterization/helpers');

test('ACC-INV-01: Cashier can purchase exactly all sellable stock', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;

  const response = await postWithCsrf(api, '/api/orders', productOrder(20));

  expect(response.status()).toBe(201);
  expect((await response.json()).items[0].qty).toBe(20);
  expect(harness.businessStore.data.products[0].stock).toBe(0);
});

test('ACC-INV-02: quantity above sellable stock is rejected without an order or stock change', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const beforeOrders = harness.businessStore.data.orders.length;

  const response = await postWithCsrf(api, '/api/orders', productOrder(21));

  expect(response.status()).toBe(409);
  expect(harness.businessStore.data.products[0].stock).toBe(20);
  expect(harness.businessStore.data.orders).toHaveLength(beforeOrders);
});

test('ACC-INV-03: duplicate product lines are preserved while their combined quantity is deducted once', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const beforeOrders = harness.businessStore.data.orders.length;

  const response = await postWithCsrf(api, '/api/orders', productOrder(undefined, {
    items: [{ id: product.id, qty: 7 }, { id: product.id, qty: 13 }]
  }));

  expect(response.status()).toBe(201);
  const order = await response.json();
  expect(order.items.map(item => item.qty)).toEqual([7, 13]);
  expect(order.subtotal).toBe(product.price * 20);
  expect(harness.businessStore.data.products[0].stock).toBe(0);
  expect(harness.businessStore.data.orders).toHaveLength(beforeOrders + 1);
});

test('ACC-INV-04: missing, zero, negative, fractional, and malformed quantities are rejected', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const beforeOrders = harness.businessStore.data.orders.length;
  const invalidItems = [
    { id: product.id },
    { id: product.id, qty: 0 },
    { id: product.id, qty: -2 },
    { id: product.id, qty: 2.25 },
    { id: product.id, qty: 'oops' }
  ];

  for (const item of invalidItems) {
    const response = await postWithCsrf(api, '/api/orders', productOrder(undefined, { items: [item] }));
    expect(response.status(), JSON.stringify(item)).toBe(400);
  }

  expect(harness.businessStore.data.products[0].stock).toBe(20);
  expect(harness.businessStore.data.orders).toHaveLength(beforeOrders);
});

test('ACC-INV-05: duplicate lines whose combined quantity exceeds stock are rejected without mutation', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const beforeOrders = harness.businessStore.data.orders.length;

  const response = await postWithCsrf(api, '/api/orders', productOrder(undefined, {
    items: [{ id: product.id, qty: 15 }, { id: product.id, qty: 6 }]
  }));

  expect(response.status()).toBe(409);
  expect(harness.businessStore.data.products[0].stock).toBe(20);
  expect(harness.businessStore.data.orders).toHaveLength(beforeOrders);
});
