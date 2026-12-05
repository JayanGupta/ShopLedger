'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1001, date: '15/03/2022' },
      { id: 1002, date: '30/01/2022' },
      { id: 1003, date: '28/12/2021' }
    ]
  };
}

function meeraDb() {
  return {
    nextSettlementId: 1,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts picker dates but keeps ledger dates', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  assert.deepEqual(orders.list(orderDb()).map(order => order.id), [1001, 1002, 1003]);
});

test('orders.list from picker date excludes dates before the selected day', () => {
  assert.deepEqual(
    orders.list(orderDb(), { from: '2022-01-01' }).map(order => order.id),
    [1001, 1002]
  );
});

test('orders.list to picker date includes all dates on or before the selected day', () => {
  assert.deepEqual(
    orders.list(orderDb(), { to: '2022-03-15' }).map(order => order.id),
    [1001, 1002, 1003]
  );
});

test('CURRENT BEHAVIOUR: numeric settlement of 500 updates Meera to ₹732.01', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string settlement of "500" is converted before updating Meera’s balance', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected', () => {
  const result = ledger.recordSettlement(meeraDb(), 7, 0);
  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
});

test('CURRENT BEHAVIOUR: negative settlement is rejected', () => {
  const result = ledger.recordSettlement(meeraDb(), 7, -50);
  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
});

test('non-numeric string settlement is rejected without changing the ledger', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders.list sorts by real date newest first', () => {
  assert.deepEqual(orders.list(orderDb()).map(order => order.id), [1001, 1002, 1003]);
});

test('orders.list applies YYYY-MM-DD from and to filters to DD/MM/YYYY dates', () => {
  const db = orderDb();
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map(order => order.id), [1001, 1002]);
  assert.deepEqual(orders.list(db, { to: '2022-03-15' }).map(order => order.id), [1001, 1002, 1003]);
  assert.deepEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-01-31' }).map(order => order.id),
    [1002]
  );
});

test('recordSettlement treats a JSON string amount as a number and computes Meera’s balance', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('recordSettlement rejects zero, negative, and non-numeric amounts without changing the ledger', () => {
  for (const amount of [0, -50, 'not-a-number']) {
    const db = meeraDb();
    const result = ledger.recordSettlement(db, 7, amount);

    assert.equal(result.ok, false, `amount ${String(amount)} should be rejected`);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
