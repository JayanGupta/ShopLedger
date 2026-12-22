'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function makeOrderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function makeLedgerDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 32.01,
      totalBilled: 2400,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list(makeOrderDb());
  assert.deepEqual(result.map((order) => order.date), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: orders.list from date picker input filters by calendar date', () => {
  const result = orders.list(makeOrderDb(), { from: '2022-01-01' });
  assert.deepEqual(result.map((order) => order.date), [
    '15/03/2022',
    '30/01/2022'
  ]);
});

test('CURRENT BEHAVIOUR: orders.list to date picker input filters by calendar date', () => {
  const result = orders.list(makeOrderDb(), { to: '2022-03-01' });
  assert.deepEqual(result.map((order) => order.date), [
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: orders.list combined picker range returns matching dates', () => {
  const result = orders.list(makeOrderDb(), {
    from: '2022-01-01',
    to: '2022-03-01'
  });
  assert.deepEqual(result.map((order) => order.date), ['30/01/2022']);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey creates an ISO sortable key', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates Meera balance correctly', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'Payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement amount is added numerically', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'Payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected', () => {
  for (const amount of [0, -500]) {
    const db = makeLedgerDb();
    const result = ledger.recordSettlement(db, 7, amount, 'upi', 'Payment');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement amount is rejected safely', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', 'Payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CORRECT BEHAVIOUR: order history sorts newest first by calendar date', () => {
  const result = orders.list(makeOrderDb());
  assert.deepEqual(result.map((order) => order.date), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('CORRECT BEHAVIOUR: picker date ranges include only real dates in range', () => {
  const db = makeOrderDb();
  const from = orders.list(db, { from: '2022-01-01' });
  const to = orders.list(db, { to: '2022-03-01' });
  const range = orders.list(db, { from: '2022-01-01', to: '2022-03-01' });

  assert.deepEqual(from.map((order) => order.id), [1, 2]);
  assert.deepEqual(to.map((order) => order.id), [2, 3]);
  assert.deepEqual(range.map((order) => order.id), [2]);
});

test('CORRECT BEHAVIOUR: dates.normalizeDateKey returns a sortable ISO date key', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('CORRECT BEHAVIOUR: string settlement becomes numeric and Meera balance is 732.01', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'Payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');
});

test('CORRECT BEHAVIOUR: non-numeric settlement amount is rejected without changing ledger', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', 'Payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
