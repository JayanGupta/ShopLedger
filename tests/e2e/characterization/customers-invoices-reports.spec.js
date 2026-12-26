'use strict';

const { test, expect } = require('../fixtures/shopledger');
const { postWithCsrf } = require('./helpers');

test('CHAR-CUST-01: Customer sees only mapped account and settlement records', async ({ signInAs, api }) => {
  await signInAs('Customer');
  const response = await api.get('/api/customers');
  expect(response.status()).toBe(200);
  const result = await response.json();
  expect(result.customers.map(customer => customer.id)).toEqual([41]);
  expect(result.settlements.every(settlement => settlement.customerId === 41)).toBe(true);
});

test('CHAR-SET-01: positive string settlement is accepted but totalSettled uses string concatenation', async ({ signInAs, harness, api }) => {
  await signInAs('Finance');
  const response = await postWithCsrf(api, '/api/customers/41/settle', { amount: '12.50', mode: 'upi' });
  expect(response.status()).toBe(201);
  const result = await response.json();
  expect(result.customer.totalSettled).toBe('012.50');
  expect(harness.businessStore.data.settlements[0].amount).toBe(12.5);
});

test('CHAR-SET-02: malformed positive-looking string is accepted and can produce a null JSON balance', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const response = await postWithCsrf(api, '/api/customers/41/settle', { amount: 'not-a-number', mode: 'upi' });
  expect(response.status()).toBe(201);
  const result = await response.json();
  expect(result.customer.totalSettled).toBe('0not-a-number');
  expect(result.customer.balance).toBeNull();
  expect(harness.businessStore.data.settlements.length).toBe(2);
});

test('CHAR-SET-05: a repeated successful settlement request creates another record', async ({ signInAs, harness, api }) => {
  await signInAs('Finance');
  const payload = { amount: 2, mode: 'cash' };
  const first = await postWithCsrf(api, '/api/customers/41/settle', payload, undefined, { 'Idempotency-Key': 'settlement-retry-1' });
  const second = await postWithCsrf(api, '/api/customers/41/settle', payload, undefined, { 'Idempotency-Key': 'settlement-retry-1' });
  expect(first.status()).toBe(201);
  expect(second.status()).toBe(201);
  expect(harness.businessStore.data.settlements).toHaveLength(3);
});

test('CHAR-TX-04: settlement write failure responds 500 after in-memory balance and receipt mutation', async ({ signInAs, harness, api }) => {
  await signInAs('Finance');
  const before = {
    totalSettled: harness.businessStore.data.customers[0].totalSettled,
    settlements: harness.businessStore.data.settlements.length
  };
  harness.businessStore.write = () => { throw new Error('fake isolated write failure'); };
  const response = await postWithCsrf(api, '/api/customers/41/settle', { amount: 1, mode: 'cash' });
  expect(response.status()).toBe(500);
  expect(harness.businessStore.data.customers[0].totalSettled).toBe(before.totalSettled + 1);
  expect(harness.businessStore.data.settlements.length).toBe(before.settlements + 1);
});

test('CHAR-SET-03: missing, zero, and negative settlement amounts are rejected without mutation', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const before = {
    totalSettled: harness.businessStore.data.customers[0].totalSettled,
    settlements: harness.businessStore.data.settlements.length
  };
  for (const body of [{}, { amount: 0 }, { amount: -1 }]) {
    expect((await postWithCsrf(api, '/api/customers/41/settle', body)).status()).toBe(400);
  }
  expect(harness.businessStore.data.customers[0].totalSettled).toBe(before.totalSettled);
  expect(harness.businessStore.data.settlements.length).toBe(before.settlements);
});

test('CHAR-SET-04: unrecognized settlement mode is stored by the current route', async ({ signInAs, harness, api }) => {
  await signInAs('Finance');
  const response = await postWithCsrf(api, '/api/customers/41/settle', { amount: 1, mode: 'crypto' });
  expect(response.status()).toBe(201);
  expect(harness.businessStore.data.settlements[0].mode).toBe('crypto');
});

test('CHAR-IDEM-01: repeated identical order submissions create two orders and deduct stock twice', async ({ signInAs, harness, api }) => {
  await signInAs('Cashier');
  const payload = { items: [{ id: 1, qty: 1 }], paymentMode: 'cash' };
  const before = harness.businessStore.data.orders.length;
  const first = await postWithCsrf(api, '/api/orders', payload);
  const token = await (await api.get('/auth/csrf')).json();
  const second = await postWithCsrf(api, '/api/orders', payload, token.csrfToken);
  expect(first.status()).toBe(201);
  expect(second.status()).toBe(201);
  expect(harness.businessStore.data.orders.length).toBe(before + 2);
  expect(harness.businessStore.data.products[0].stock).toBe(18);
});

test('CHAR-IDEM-02: repeated identical settlement submissions create two settlement records', async ({ signInAs, harness, api }) => {
  await signInAs('Finance');
  const payload = { amount: 1, mode: 'upi' };
  const before = harness.businessStore.data.settlements.length;
  const first = await postWithCsrf(api, '/api/customers/41/settle', payload);
  const token = await (await api.get('/auth/csrf')).json();
  const second = await postWithCsrf(api, '/api/customers/41/settle', payload, token.csrfToken);
  expect(first.status()).toBe(201);
  expect(second.status()).toBe(201);
  expect(harness.businessStore.data.settlements.length).toBe(before + 2);
});

test('CHAR-INV-08: printable invoice response uses checkout totals for the harness order', async ({ signInAs, api }) => {
  await signInAs('Cashier');
  const response = await api.get('/orders/201/invoice');
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain('₹100.00');
  expect(html).toContain('₹5.00');
  expect(html).toContain('₹105.00');
  expect(html).toContain('Print Invoice');
});

test('CHAR-CUST-02: customer ownership query tampering does not reveal another account', async ({ signInAs, api }) => {
  await signInAs('Customer');
  const response = await api.get('/api/customers?id=42&customerId=42');
  expect(response.status()).toBe(200);
  expect((await response.json()).customers.map(customer => customer.id)).toEqual([41]);
  expect((await api.get('/orders/202/invoice')).status()).toBe(404);
});

test('CHAR-REPORT-01: Finance GST reconciliation reports the fake seeded orders', async ({ signInAs, api }) => {
  await signInAs('Finance');
  const response = await api.get('/api/reports/gst-reconciliation');
  expect(response.status()).toBe(200);
  const result = await response.json();
  expect(result.totalChecked).toBe(2);
  expect(result.mismatchCount).toBe(0);
});

test('CHAR-REPORT-02: Manager dashboard returns seeded business summary', async ({ signInAs, api }) => {
  await signInAs('Manager');
  const dashboard = await api.get('/api/reports/dashboard');
  expect(dashboard.status()).toBe(200);
  expect((await dashboard.json()).summary).toBeTruthy();

});

test('CHAR-REPORT-03: Administrator export contains only the fake in-memory customer records', async ({ signInAs, api }) => {
  await signInAs('Administrator');
  const response = await api.get('/api/admin/export');
  expect(response.status()).toBe(200);
  const snapshot = await response.json();
  expect(snapshot.customers.map(customer => customer.name)).toEqual(['Fake Customer One', 'Fake Customer Two']);
  expect(snapshot.orders).toHaveLength(2);
});
