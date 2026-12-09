const assert = require('node:assert/strict');
const { once } = require('node:events');
const test = require('node:test');
const seed = require('../data/db.json');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');
const store = require('../lib/store');

test('legacy display dates remain intact and fiscal years start on 1 April', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
  assert.equal(orders.get(seed, 1004).date, '30/01/2022');
});

test('history sorts across months and years and includes both filter endpoints', () => {
  const ids = list => list.map(({ id }) => id);
  assert.deepEqual(ids(orders.list(seed)), [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
  assert.deepEqual(ids(orders.list(seed, { from: '2022-01-05', to: '30/01/2022' })), [1004, 1003, 1002]);
  assert.deepEqual(ids(orders.list(seed, { from: '2022-03-01', status: 'pending', search: '1007' })), [1007]);
  assert.deepEqual(ids(orders.list(seed, { to: '2021-12-28' })), [1001]);
});

test('date keys validate leap days and keep malformed legacy rows outside filtered results', () => {
  assert.equal(dates.normalizeDateKey('29/02/2024'), '2024-02-29');
  assert.equal(dates.normalizeDateKey('29/02/2023'), null);
  assert.equal(dates.normalizeDateKey('2024-04-31'), null);
  const db = { orders: [
    { id: 1, date: '02/01/2022' },
    { id: 2, date: '2022-01-02' },
    { id: 3, date: '31/11/2022' }
  ] };
  assert.deepEqual(orders.list(db).map(({ id }) => id), [2, 1, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map(({ id }) => id), [2, 1]);
  assert.deepEqual(orders.list(db, { to: '2022-01-32' }), []);
  assert.deepEqual(orders.list(db, { from: '2022-01-03', to: '2022-01-01' }), []);
});

test('legacy numeric strings and decimal-string settlements reconcile to the paise', () => {
  const db = structuredClone(seed);
  const customer = db.customers.find(({ id }) => id === 1);
  for (const key of ['openingBalance', 'totalBilled', 'totalSettled']) customer[key] = String(customer[key]);
  assert.equal(ledger.listCustomers(db).find(({ id }) => id === 1).balance, 1232.01);
  const result = ledger.recordSettlement(db, 1, '500', 'upi');
  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  ledger.recordSettlement(db, 1, '0.10');
  ledger.recordSettlement(db, 1, 0.2);
  assert.equal(customer.totalSettled, 1700.3);
  assert.equal(customer.balance, 731.71);
});

test('invalid settlements leave the balance, transaction history and ID unchanged', () => {
  const db = structuredClone(seed);
  const before = structuredClone(db);
  for (const amount of [0, -1, 0.001, '', '5.001', '1e2', '0x20', 'Infinity', Infinity, true, [500]]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, before);
  }
});

test('credit checks and reversals use the same normalized balance as settlements', () => {
  const db = { customers: [{
    id: 1, name: 'Test customer', openingBalance: '10.20', totalBilled: '30.10',
    totalSettled: '5.25', creditLimit: '40.00'
  }] };
  assert.equal(ledger.chargeOrderToKhata(db, 1, 4.96).ok, false);
  const charge = ledger.chargeOrderToKhata(db, 1, 4.95);
  assert.equal(charge.ok, true);
  assert.equal(charge.customer.balance, 40);
  ledger.reverseOrderDebit(db, 1, 4.95);
  assert.equal(ledger.listCustomers(db)[0].balance, 35.05);
});

test('date filtering and a string settlement work through the HTTP endpoints', async t => {
  let saved = structuredClone(seed);
  t.mock.method(store, 'read', () => structuredClone(saved));
  t.mock.method(store, 'write', next => { saved = structuredClone(next); });
  const server = require('../server').listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const january = await (await fetch(base + '/api/orders?from=2022-01-01&to=2022-01-31')).json();
  assert.deepEqual(january.map(({ id }) => id), [1004, 1003, 1002]);
  const payment = await fetch(base + '/api/customers/1/settle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: '500' })
  });
  assert.equal(payment.status, 201);
  const result = await payment.json();
  assert.equal(result.customer.balance, 732.01);
  const ledgerView = await (await fetch(base + '/api/customers')).json();
  assert.equal(ledgerView.customers.find(({ id }) => id === 1).totalSettled, 1700);
  assert.equal(ledgerView.settlements[0].amount, 500);
});
