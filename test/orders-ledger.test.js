'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function makeOrdersDb() {
  return {
    orders: [
      { id: 1001, date: '15/03/2022' },
      { id: 1002, date: '30/01/2022' },
      { id: 1003, date: '28/12/2021' }
    ]
  };
}

function makeLedgerDb() {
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

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const listed = orders.list(makeOrdersDb());
  assert.deepEqual(listed.map((order) => order.id), [1001, 1002, 1003]);
});

test('FIXED BEHAVIOUR: date picker from filter includes only dates at or after the bound', () => {
  const listed = orders.list(makeOrdersDb(), { from: '2022-01-01' });
  assert.deepEqual(listed.map((order) => order.id), [1001, 1002]);
});

test('FIXED BEHAVIOUR: date picker to filter includes dates up to the bound', () => {
  const listed = orders.list(makeOrdersDb(), { to: '2022-02-01' });
  assert.deepEqual(listed.map((order) => order.id), [1002, 1003]);
});

test('FIXED BEHAVIOUR: date picker range selects dates inclusively', () => {
  const listed = orders.list(makeOrdersDb(), { from: '2022-01-01', to: '2022-02-01' });
  assert.deepEqual(listed.map((order) => order.id), [1002]);
});

test('FIXED BEHAVIOUR: normalizeDateKey returns sortable YYYY-MM-DD keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement amount 500 reduces Meera balance by 500', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement amount is converted to a number', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without a ledger entry', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, 0);
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without a ledger entry', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, -500);
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: non-numeric settlement is rejected without a ledger entry', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: orders.list sorts and filters real DD/MM/YYYY dates', () => {
  const db = makeOrdersDb();
  assert.deepEqual(orders.list(db).map((order) => order.id), [1001, 1002, 1003]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map((order) => order.id), [1001, 1002]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map((order) => order.id), [1002, 1003]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id), [1002]);
});

test('FIXED BEHAVIOUR: normalizeDateKey returns a sortable real-date key', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('FIXED BEHAVIOUR: numeric and string settlement amounts produce the same balance', () => {
  const numericDb = makeLedgerDb();
  const stringDb = makeLedgerDb();
  const numeric = ledger.recordSettlement(numericDb, 7, 500);
  const string = ledger.recordSettlement(stringDb, 7, '500');

  assert.equal(numeric.customer.balance, 732.01);
  assert.equal(string.customer.balance, 732.01);
  assert.equal(string.customer.totalSettled, 1700);
  assert.equal(typeof string.settlement.amount, 'number');
});

test('FIXED BEHAVIOUR: zero, negative, and non-numeric settlement amounts are rejected', () => {
  for (const amount of [0, -500, 'not-a-number']) {
    const db = makeLedgerDb();
    const result = ledger.recordSettlement(db, 7, amount);
    assert.equal(result.ok, false, `amount ${String(amount)} should be rejected`);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});


