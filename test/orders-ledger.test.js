'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1001, date: '15/03/2022', customer: 'March Customer' },
      { id: 1002, date: '30/01/2022', customer: 'January Customer' },
      { id: 1003, date: '28/12/2021', customer: 'December Customer' }
    ]
  };
}

function ledgerDb() {
  return {
    nextSettlementId: 505,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('CURRENT BEHAVIOUR: normalizeDateKey converts ISO dates and leaves DD/MM/YYYY text', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 2022-01-30 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey('28/12/2021'), '28/12/2021');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('FIXED BEHAVIOUR: orders.list sorts newest first by real date', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map((item) => item.id), [1001, 1002, 1003]);
});

test('FIXED BEHAVIOUR: orders.list from filter includes only dates on or after the ISO boundary', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01' });
  assert.deepEqual(result.map((item) => item.id), [1001, 1002]);
});

test('FIXED BEHAVIOUR: orders.list to filter includes only dates on or before the ISO boundary', () => {
  const result = orders.list(orderDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map((item) => item.id), [1002, 1003]);
});

test('CURRENT BEHAVIOUR: numeric settlement of 500 updates Meera balance to 732.01', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'cash received');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement of 500 is normalized before updating the balance', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'cash received');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without changing the ledger', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 0, 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without changing the ledger', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, -500, 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: nonnumeric settlement is rejected without changing ledger values', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CORRECT BEHAVIOUR: orders sort by real date and YYYY-MM-DD range filters are inclusive', () => {
  const db = orderDb();
  const all = orders.list(db);
  const range = orders.list(db, { from: '2022-01-01', to: '2022-02-01' });

  assert.deepEqual(all.map((item) => item.id), [1001, 1002, 1003]);
  assert.deepEqual(range.map((item) => item.id), [1002]);
});

test('CORRECT BEHAVIOUR: string settlements become numbers and invalid amounts are rejected', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'cash received');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -500, 'not-a-number']) {
    const invalidDb = ledgerDb();
    const invalidResult = ledger.recordSettlement(invalidDb, 1, amount, 'upi', '');
    assert.equal(invalidResult.ok, false, `amount ${String(amount)} should be rejected`);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
