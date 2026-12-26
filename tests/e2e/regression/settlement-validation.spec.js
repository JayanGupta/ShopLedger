'use strict';

const { test, expect } = require('../fixtures/shopledger');
const { csrfToken, postWithCsrf } = require('../characterization/helpers');

test('REG-SET-01: missing, nonnumeric, nonfinite, zero, and negative amounts are rejected without mutation', async ({ signInAs, harness, api }) => {
  await signInAs('Finance');
  const customer = harness.businessStore.data.customers[0];
  const before = {
    totalSettled: customer.totalSettled,
    balance: customer.balance,
    settlements: harness.businessStore.data.settlements.length,
    reads: harness.businessStore.reads,
    writes: harness.businessStore.writes
  };
  const invalidBodies = [
    {},
    { amount: null },
    { amount: '12.50' },
    { amount: 0 },
    { amount: -1 },
    { amount: 'not-a-number' },
    { amount: NaN },
    { amount: Infinity },
    { amount: -Infinity }
  ];

  for (const body of invalidBodies) {
    const response = await postWithCsrf(api, '/api/customers/41/settle', body);
    expect(response.status(), JSON.stringify(body)).toBe(400);
  }

  const token = await csrfToken(api);
  for (const rawBody of ['{"amount":1e999,"mode":"upi"}', '{"amount":-1e999,"mode":"upi"}']) {
    const response = await api.post('/api/customers/41/settle', {
      data: rawBody,
      headers: { 'content-type': 'application/json', 'x-csrf-token': token }
    });
    expect(response.status()).toBe(400);
  }

  expect(customer.totalSettled).toBe(before.totalSettled);
  expect(customer.balance).toBe(before.balance);
  expect(harness.businessStore.data.settlements).toHaveLength(before.settlements);
  expect(harness.businessStore.reads).toBe(before.reads);
  expect(harness.businessStore.writes).toBe(before.writes);
});

test('REG-SET-02: unsupported settlement modes are rejected without mutation', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const customer = harness.businessStore.data.customers[0];
  const before = {
    totalSettled: customer.totalSettled,
    balance: customer.balance,
    settlements: harness.businessStore.data.settlements.length,
    reads: harness.businessStore.reads,
    writes: harness.businessStore.writes
  };

  for (const mode of ['crypto', '', ' CASH ', null, 5, {}]) {
    const response = await postWithCsrf(api, '/api/customers/41/settle', { amount: 1, mode });
    expect(response.status(), String(mode)).toBe(400);
  }

  expect(customer.totalSettled).toBe(before.totalSettled);
  expect(customer.balance).toBe(before.balance);
  expect(harness.businessStore.data.settlements).toHaveLength(before.settlements);
  expect(harness.businessStore.reads).toBe(before.reads);
  expect(harness.businessStore.writes).toBe(before.writes);
});

test.describe('REG-SET-AUTH-Customer: customer settlement permissions and ownership', () => {
  test.use({ role: 'Customer' });

  test('Customer cannot settle their own or another customer account', async ({ signInAs, harness, api }) => {
    await signInAs('Customer');
    const beforeReads = harness.businessStore.reads;
    const beforeWrites = harness.businessStore.writes;
    const beforeSettlements = harness.businessStore.data.settlements.length;

    const own = await postWithCsrf(api, '/api/customers/41/settle', { amount: 1, mode: 'upi' });
    const other = await postWithCsrf(api, '/api/customers/42/settle', { amount: 1, mode: 'upi' });

    expect(own.status()).toBe(403);
    expect(other.status()).toBe(403);
    expect(harness.businessStore.reads).toBe(beforeReads);
    expect(harness.businessStore.writes).toBe(beforeWrites);
    expect(harness.businessStore.data.settlements).toHaveLength(beforeSettlements);
  });
});
