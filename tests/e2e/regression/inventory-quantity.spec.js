'use strict';

const { test, expect } = require('../fixtures/shopledger');
const { postWithCsrf, productOrder } = require('../characterization/helpers');

test('REG-INV-01: duplicate lines are aggregated before rejecting an over-stock order', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const beforeOrders = harness.businessStore.data.orders.length;

  const response = await postWithCsrf(api, '/api/orders', productOrder(undefined, {
    items: [{ id: product.id, qty: 11 }, { id: product.id, qty: 10 }]
  }));

  expect(response.status()).toBe(409);
  expect(harness.businessStore.data.products[0].stock).toBe(20);
  expect(harness.businessStore.data.orders).toHaveLength(beforeOrders);
});

test('REG-INV-02: invalid quantities return 400 without changing stock or orders', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const beforeOrders = harness.businessStore.data.orders.length;
  const invalidItems = [
    { id: product.id },
    { id: product.id, qty: 0 },
    { id: product.id, qty: -1 },
    { id: product.id, qty: 1.5 },
    { id: product.id, qty: '2' },
    { id: product.id, qty: 'not-a-number' },
    { id: product.id, qty: null }
  ];

  for (const item of invalidItems) {
    const response = await postWithCsrf(api, '/api/orders', productOrder(undefined, { items: [item] }));
    expect(response.status(), JSON.stringify(item)).toBe(400);
  }

  expect(product.stock).toBe(20);
  expect(harness.businessStore.data.orders).toHaveLength(beforeOrders);
});

test('REG-INV-03: an aggregate quantity equal to sellable stock succeeds and deducts it once', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const beforeOrders = harness.businessStore.data.orders.length;

  const response = await postWithCsrf(api, '/api/orders', productOrder(undefined, {
    items: [{ id: product.id, qty: 8 }, { id: product.id, qty: 12 }]
  }));

  expect(response.status()).toBe(201);
  const order = await response.json();
  expect(order.items.map(item => item.qty)).toEqual([8, 12]);
  expect(harness.businessStore.data.products[0].stock).toBe(0);
  expect(harness.businessStore.data.orders).toHaveLength(beforeOrders + 1);
});
