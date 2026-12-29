'use strict';

const { test, expect } = require('../fixtures/shopledger');
const { postWithCsrf } = require('../characterization/helpers');

test('ACC-SET-01: sequential numeric settlements add as numbers and receipts retain numeric amounts', async ({ signInAs, harness, api }) => {
  await signInAs('Finance');
  const customer = harness.businessStore.data.customers[0];
  const first = await postWithCsrf(api, '/api/customers/41/settle', { amount: 12.5, mode: 'upi' });
  expect(first.status()).toBe(201);
  const second = await postWithCsrf(api, '/api/customers/41/settle', { amount: 7.25, mode: 'cash' });

  expect(second.status()).toBe(201);
  const result = await second.json();
  expect(typeof result.customer.totalSettled).toBe('number');
  expect(result.customer.totalSettled).toBe(19.75);
  expect(result.customer.balance).toBe(80.25);
  const receipts = harness.businessStore.data.settlements.slice(0, 2);
  expect(receipts.map(receipt => receipt.amount)).toEqual([7.25, 12.5]);
  expect(receipts.every(receipt => typeof receipt.amount === 'number')).toBe(true);
  expect(harness.businessStore.data.customers[0].totalSettled).toBe(19.75);
});

test('ACC-SET-02: cash, UPI, and NEFT are accepted and normalized to lowercase', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const modes = ['CASH', 'UpI', 'nEfT'];

  for (const mode of modes) {
    const response = await postWithCsrf(api, '/api/customers/41/settle', { amount: 1, mode });
    expect(response.status(), mode).toBe(201);
    expect((await response.json()).settlement.mode).toBe(mode.toLowerCase());
  }

  expect(harness.businessStore.data.settlements.slice(0, 3).map(receipt => receipt.mode)).toEqual(['neft', 'upi', 'cash']);
});

test('ACC-SET-03: omitted settlement mode preserves the existing UPI default', async ({ signInAs, api }) => {
  await signInAs('Finance');
  const response = await postWithCsrf(api, '/api/customers/41/settle', { amount: 2 });

  expect(response.status()).toBe(201);
  expect((await response.json()).settlement.mode).toBe('upi');
});

test.describe('ACC-SET-04: customer account visibility and staff settlement authorization', () => {
  test('Customer sees only their mapped account and cannot settle it', async ({ signInAs, harness, api }) => {
    await signInAs('Customer');
    const list = await api.get('/api/customers');
    expect(list.status()).toBe(200);
    expect((await list.json()).customers.map(customer => customer.id)).toEqual([41]);

    const before = harness.businessStore.data.settlements.length;
    const response = await postWithCsrf(api, '/api/customers/41/settle', { amount: 1, mode: 'upi' });
    expect(response.status()).toBe(403);
    expect(harness.businessStore.data.settlements).toHaveLength(before);
  });

  test('Cashier retains authorized settlement access', async ({ signInAs, api }) => {
    await signInAs('Cashier');
    const response = await postWithCsrf(api, '/api/customers/42/settle', { amount: 1, mode: 'neft' });
    expect(response.status()).toBe(201);
  });
});
