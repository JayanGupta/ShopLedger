'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function ordersDb() {
  return {
    orders: [
      { id: 101, date: '15/03/2022' },
      { id: 102, date: '30/01/2022' },
      { id: 103, date: '28/12/2021' }
    ]
  };
}

function meeraDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('orders.list sorts mixed dates newest first by calendar date', () => {
  const result = orders.list(ordersDb());
  assert.deepEqual(result.map(order => order.id), [101, 102, 103]);
});
test('orders.list applies YYYY-MM-DD from and to filters to DD/MM/YYYY orders', () => {
  const db = ordersDb();
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map(order => order.id), [101, 102]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map(order => order.id), [102, 103]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map(order => order.id), [102]);
});

test('dates.normalizeDateKey returns sortable YYYY-MM-DD keys', () => {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '2022-01-30');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera to ₹732.01', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'cash desk');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('ledger.recordSettlement treats JSON string settlement as a number', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'cash desk');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('ledger.recordSettlement rejects zero, negative and non-numeric amounts without mutation', () => {
  for (const amount of [0, -1]) {
    const db = meeraDb();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 7, amount, 'upi', 'invalid amount');
    assert.equal(result.ok, false);
    assert.deepEqual(db, before);
  }

  const db = meeraDb();
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 7, 'not-money', 'upi', 'invalid amount');
  assert.equal(result.ok, false);
  assert.deepEqual(db, before);
});
