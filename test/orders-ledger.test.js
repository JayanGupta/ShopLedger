'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderData() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function customerData() {
  return {
    nextSettlementId: 505,
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: []
  };
}

function ids(filters) {
  return orders.list(orderData(), filters).map((order) => order.id);
}

test('CURRENT BEHAVIOUR: default order sorting uses calendar dates', () => {
  assert.deepEqual(ids(), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker filters use calendar dates', () => {
  assert.deepEqual(ids({ from: '2022-02-01' }), [1]);
  assert.deepEqual(ids({ to: '2022-02-28' }), [2, 3]);
  assert.deepEqual(ids({ from: '2022-02-01', to: '2022-02-28' }), []);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day first and accepts invalid dates', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-02-31'), '31/02/2022');
  assert.equal(dates.normalizeDateKey('nonsense'), 'nonsense');
  assert.equal(dates.normalizeDateKey(null), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance', () => {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.nextSettlementId, 506);
});

test('CURRENT BEHAVIOUR: string settlement adds numerically', () => {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -1]) {
    const db = customerData();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 505);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual(db, customerData());
});

test('FIXED BEHAVIOUR: orders sort newest first by calendar date', () => {
  assert.deepEqual(ids(), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: date picker bounds filter calendar dates inclusively', () => {
  assert.deepEqual(ids({ from: '2022-02-01' }), [1]);
  assert.deepEqual(ids({ to: '2022-02-28' }), [2, 3]);
  assert.deepEqual(ids({ from: '2022-02-01', to: '2022-02-28' }), []);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-03-15' }), [1, 2]);
});

test('FIXED BEHAVIOUR: string settlement reduces Meera balance numerically', () => {
  const db = customerData();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: invalid settlements leave the ledger unchanged', () => {
  for (const amount of [0, -1, 'abc', '', '  ', null, NaN, Infinity, true]) {
    const db = customerData();
    const before = customerData();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false, `amount ${String(amount)}`);
    assert.deepEqual(db, before);
  }
});
