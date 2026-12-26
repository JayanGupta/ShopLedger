'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function ledgerDb() {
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

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates by real date newest first', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list applies the picker range to DD/MM/YYYY order dates', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.id), [2]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey rearranges ISO dates but leaves display dates intact', () => {
  assert.equal(dates.normalizeDateKey('2022-01-15'), '15/01/2022');
  assert.equal(dates.normalizeDateKey('15/01/2022'), '15/01/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 reduces Meera balance to ₹732.01', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'cash received');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement "500" is treated as a number and reduces balance correctly', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'cash received');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without changing the customer', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 7, 0);

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without changing the customer', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 7, -10);

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without changing the customer', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates by real newest-first order', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD date-picker range includes January orders only', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.id), [2]);
});

test('FIXED BEHAVIOUR: numeric and JSON string settlement amounts reduce Meera balance to ₹732.01', () => {
  for (const amount of [500, '500']) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 7, amount, 'upi', 'cash received');

    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  }
});

test('FIXED BEHAVIOUR: zero, negative and non-numeric settlements are rejected', () => {
  for (const amount of [0, -10, 'not-a-number']) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 7, amount);

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
