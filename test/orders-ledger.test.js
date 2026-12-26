'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function makeDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ],
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('FIXED BEHAVIOUR: normalizeDateKey produces sortable ISO date keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('FIXED BEHAVIOUR: orders.list sorts newest first by real date', () => {
  const result = orders.list(makeDb(), {});
  assert.deepEqual(result.map((order) => order.date), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD from filter excludes dates before the bound', () => {
  const result = orders.list(makeDb(), { from: '2022-01-01' });
  assert.deepEqual(result.map((order) => order.date), [
    '15/03/2022',
    '30/01/2022'
  ]);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD to filter includes dates before the bound', () => {
  const result = orders.list(makeDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.date), [
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('FIXED BEHAVIOUR: numeric settlement of 500 leaves Meera at ₹732.01', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement amount 500 updates Meera to ₹732.01', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: zero settlement is rejected without changing customer', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 7, 0, 'cash', 'payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: negative settlement is rejected without changing customer', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 7, -50, 'cash', 'payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: non-numeric settlement is rejected without mutation', () => {
  const db = makeDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash', 'payment');

  assert.equal(result.ok, false);
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
