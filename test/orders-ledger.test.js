const { test } = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function customerDb() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [], nextSettlementId: 501
  };
}

function ids(filters) {
  return orders.list(orderDb(), filters).map(order => order.id);
}

test('orders sort newest first by real date', () => {
  assert.deepEqual(ids(), [1, 2, 3]);
});

test('ISO date filters include the correct calendar range', () => {
  assert.deepEqual(ids({ from: '2022-01-01' }), [1, 2]);
  assert.deepEqual(ids({ to: '2022-02-28' }), [2, 3]);
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-02-28' }), [2]);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-01-30' }), [2]);
});

test('normalizeDateKey produces chronological ISO keys and preserves fiscal years', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey(null), '');
  assert.equal(dates.getFiscalYear('2022-03-15'), 'FY21-22');
  assert.equal(dates.getFiscalYear('15/04/2022'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement leaves Meera owing 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.nextSettlementId, 502);
  assert.equal(db.settlements.length, 1);
});

test('string settlement leaves Meera owing 732.01', () => {
  const result = ledger.recordSettlement(customerDb(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without mutation', () => {
  for (const amount of [0, -500, '0', '-500']) {
    const db = customerDb();
    const before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});

test('non-numeric string is rejected without mutation', () => {
  const db = customerDb();
  const before = structuredClone(db);
  assert.equal(ledger.recordSettlement(db, 1, 'invalid').ok, false);
  assert.deepEqual(db, before);
});

test('orders use chronological keys and settlements accept only positive finite numbers', () => {
  assert.deepEqual(ids(), [1, 2, 3]);
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-02-28' }), [2]);
  const result = ledger.recordSettlement(customerDb(), 1, '500');
  assert.equal(result.customer.balance, 732.01);
  for (const amount of ['invalid', NaN, Infinity, true, [], {}, null, '', ' ']) {
    const db = customerDb();
    const before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});
