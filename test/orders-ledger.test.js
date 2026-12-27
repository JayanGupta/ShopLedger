const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function dateDb() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function customerDb() {
  return {
    nextSettlementId: 1,
    settlements: [],
    customers: [{
      id: 1, name: 'Meera', openingBalance: 32.01,
      totalBilled: 2400, totalSettled: 1200, balance: 1232.01
    }]
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts newest first across years', () => {
  assert.deepEqual(orders.list(dateDb()).map(order => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list includes both date picker boundaries', () => {
  assert.deepEqual(orders.list(dateDb(), { from: '2022-01-30' }).map(order => order.id), [1, 2]);
  assert.deepEqual(orders.list(dateDb(), { to: '2022-01-30' }).map(order => order.id), [2, 3]);
  assert.deepEqual(orders.list(dateDb(), {
    from: '2022-01-30', to: '2022-03-15'
  }).map(order => order.id), [1, 2]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey produces YYYY-MM-DD for both formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance by 500', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('CURRENT BEHAVIOUR: string settlement reduces Meera balance by 500', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected', () => {
  for (const amount of [0, -1]) {
    const result = ledger.recordSettlement(customerDb(), 1, amount);
    assert.equal(result.ok, false);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement string is rejected', () => {
  const db = customerDb();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, customerDb());
});

test('Orders sort newest first and apply inclusive ISO date filters by real date', () => {
  const db = dateDb();
  db.orders.reverse();
  assert.deepEqual(orders.list(db, {}).map(order => order.id), [1, 2, 3]);
  assert.deepEqual(orders.list(db, {
    from: '2021-12-28', to: '2022-01-30'
  }).map(order => order.id), [2, 3]);
  assert.deepEqual(db.orders.map(order => order.id), [3, 2, 1]);
});

test('Date keys sort chronologically and retain the April fiscal year boundary', () => {
  assert.ok(dates.normalizeDateKey('28/12/2021') < dates.normalizeDateKey('2022-03-15'));
  assert.equal(dates.getFiscalYear('31/03/2024'), 'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'), 'FY24-25');
});

test('A numeric string creates one settlement with a numeric amount', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 2);
});

test('Invalid payments leave the balance, settlement history and next ID unchanged', () => {
  for (const amount of [
    0, '0', -1, '-1', '', ' ', 'abc', '5abc', NaN, Infinity, null, true, [500], {},
    '0.001', 0.001, '0x10', '1e307', Number.MAX_VALUE
  ]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, customerDb());
  }
});

test('One paisa changes both the paid total and the balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '0.01');
  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 0.01);
  assert.equal(result.customer.totalSettled, 1200.01);
  assert.equal(result.customer.balance, 1232);
});
