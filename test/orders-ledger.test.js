'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function customerDb() {
  return {
    nextSettlementId: 501,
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

test('CURRENT BEHAVIOUR: orders.list sorts mixed dates newest first', () => {
  const db = { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };

  assert.deepEqual(orders.list(db).map(order => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: orders.list from YYYY-MM-DD includes dates on or after the boundary', () => {
  const db = { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };

  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map(order => order.date), [
    '15/03/2022'
  ]);
});

test('CURRENT BEHAVIOUR: orders.list to YYYY-MM-DD includes dates on or before the boundary', () => {
  const db = { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };

  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map(order => order.date), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey returns sortable ISO date keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement adds numeric amount to Meera total', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement treats a string amount as a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero and negative amounts', () => {
  for (const amount of [0, -500]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 7, amount, 'cash', '');
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.settlements.length, 0);
    assert.equal(db.customers[0].totalSettled, 1200);
  }
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects non-numeric text', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash', '');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(Number.isNaN(db.customers[0].balance), false);
  assert.equal(db.settlements.length, 0);
});
test('FIXED BEHAVIOUR: orders sort and filter mixed DD/MM/YYYY dates chronologically', () => {
  const db = { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };

  assert.deepEqual(orders.list(db).map(order => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map(order => order.date), [
    '15/03/2022'
  ]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map(order => order.date), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('FIXED BEHAVIOUR: settlement strings are numeric and invalid amounts are rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -500, '', 'not-a-number', true]) {
    const invalidDb = customerDb();
    const invalid = ledger.recordSettlement(invalidDb, 7, amount, 'cash', '');
    assert.equal(invalid.ok, false);
    assert.equal(invalidDb.settlements.length, 0);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
  }
});
