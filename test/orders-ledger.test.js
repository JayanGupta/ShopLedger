'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function dateDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function meeraDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }]
  };
}

test('CURRENT BEHAVIOUR: orders.list default sorting is newest first by real date', () => {
  const result = orders.list(dateDb(), {});
  assert.deepEqual(result.map((order) => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: orders.list from filter compares real dates from the picker', () => {
  const result = orders.list(dateDb(), { from: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.date), ['15/03/2022']);
});

test('CURRENT BEHAVIOUR: orders.list to filter compares real dates from the picker', () => {
  const result = orders.list(dateDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.date), ['30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts picker dates to DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement subtracts 500 from Meera balance', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement amount is converted before updating balance', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected', () => {
  for (const amount of [0, -500]) {
    const db = meeraDb();
    const result = ledger.recordSettlement(db, 7, amount, 'upi', 'payment');
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement amount is rejected without mutation', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', 'payment');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: orders use chronological sorting and inclusive picker date filters', () => {
  const db = dateDb();
  assert.deepEqual(orders.list(db, {}).map((order) => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map((order) => order.date), [
    '15/03/2022'
  ]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map((order) => order.date), [
    '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.date), [
    '30/01/2022'
  ]);
});

test('FIXED BEHAVIOUR: settlement string amounts become numbers and invalid amounts do not mutate ledger', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');

  const before = {
    totalSettled: result.customer.totalSettled,
    balance: result.customer.balance,
    settlementCount: db.settlements.length
  };
  const invalid = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', 'invalid');
  assert.equal(invalid.ok, false);
  assert.deepEqual({
    totalSettled: result.customer.totalSettled,
    balance: result.customer.balance,
    settlementCount: db.settlements.length
  }, before);
});
