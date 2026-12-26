'use strict';

const { test, expect } = require('../fixtures/shopledger');
const { postWithCsrf, productOrder } = require('../characterization/helpers');

test('REG-CAN-01: Manager cancellation restores the physical stock consumed by a completed order', async ({ signInAs, harness, api }) => {
  await signInAs('Manager');
  const product = harness.businessStore.data.products[0];
  product.stock = 20;
  product.reserved = 0;
  const created = await postWithCsrf(api, '/api/orders', productOrder(3));
  expect(created.status()).toBe(201);
  const order = await created.json();
  expect(harness.businessStore.data.products[0].stock).toBe(17);

  const cancelled = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});

  expect(cancelled.status()).toBe(200);
  expect((await cancelled.json()).status).toBe('cancelled');
  expect(harness.businessStore.data.products[0].stock).toBe(20);
  expect(harness.businessStore.data.orders.find(item => item.id === order.id)).toBeTruthy();
});

test('REG-CAN-02: unknown, already-cancelled, and unsupported-status orders are rejected without mutation', async ({ signInAs, harness, api }) => {
  await signInAs('Manager');
  const cancelledOrder = harness.businessStore.data.orders[0];
  const unsupportedOrder = harness.businessStore.data.orders[1];
  cancelledOrder.status = 'cancelled';
  unsupportedOrder.status = 'refunded';
  const before = {
    stock: harness.businessStore.data.products[0].stock,
    cancelledStatus: cancelledOrder.status,
    unsupportedStatus: unsupportedOrder.status,
    customerBilled: harness.businessStore.data.customers[0].totalBilled,
    writes: harness.businessStore.writes
  };

  const missing = await postWithCsrf(api, '/api/orders/999999/cancel', {});
  const alreadyCancelled = await postWithCsrf(api, '/api/orders/' + cancelledOrder.id + '/cancel', {});
  const unsupported = await postWithCsrf(api, '/api/orders/' + unsupportedOrder.id + '/cancel', {});

  expect(missing.status()).toBe(400);
  expect(alreadyCancelled.status()).toBe(400);
  expect(unsupported.status()).toBe(400);
  expect(harness.businessStore.data.products[0].stock).toBe(before.stock);
  expect(harness.businessStore.data.orders.find(item => item.id === cancelledOrder.id).status).toBe(before.cancelledStatus);
  expect(harness.businessStore.data.orders.find(item => item.id === unsupportedOrder.id).status).toBe(before.unsupportedStatus);
  expect(harness.businessStore.data.customers[0].totalBilled).toBe(before.customerBilled);
  expect(harness.businessStore.writes).toBe(before.writes);
});

for (const role of ['Customer', 'Cashier']) {
  test.describe('REG-CAN-AUTH-' + role + ': cancellation permission remains restricted', () => {
    test.use({ role });

    test(role + ' cannot cancel an order or mutate inventory/ledger', async ({ signInAs, harness, api }) => {
      await signInAs(role);
      const order = harness.businessStore.data.orders[0];
      const before = {
        stock: harness.businessStore.data.products[0].stock,
        status: order.status,
        customerBilled: harness.businessStore.data.customers[0].totalBilled,
        reads: harness.businessStore.reads,
        writes: harness.businessStore.writes
      };

      const response = await postWithCsrf(api, '/api/orders/' + order.id + '/cancel', {});

      expect(response.status()).toBe(403);
      expect(harness.businessStore.data.products[0].stock).toBe(before.stock);
      expect(harness.businessStore.data.orders.find(item => item.id === order.id).status).toBe(before.status);
      expect(harness.businessStore.data.customers[0].totalBilled).toBe(before.customerBilled);
      expect(harness.businessStore.reads).toBe(before.reads);
      expect(harness.businessStore.writes).toBe(before.writes);
    });
  });
}
