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

function customerDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 32.01,
      totalBilled: 2400,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: orders.list default ordering sorts mixed dates newest first', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list YYYY-MM-DD range filter keeps only January order', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01', to: '2022-01-31' });
  assert.deepEqual(result.map((order) => order.id), [2]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey returns ISO keys for both supported formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('CURRENT BEHAVIOUR: dates.getFiscalYear handles DD/MM/YYYY and ISO dates', () => {
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-03-15'), 'FY21-22');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement numeric 500 updates Meera balance correctly', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash', 'counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement string "500" updates Meera balance numerically', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', 'counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects numeric zero', () => {
  const result = ledger.recordSettlement(customerDb(), 7, 0, 'cash', '');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects negative amount', () => {
  const result = ledger.recordSettlement(customerDb(), 7, -25, 'cash', '');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects non-numeric string without mutation', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash', '');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: orders.list applies YYYY-MM-DD picker range to DD/MM/YYYY orders', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01', to: '2022-01-31' });
  assert.deepEqual(result.map((order) => order.id), [2]);
});

test('FIXED BEHAVIOUR: dates.normalizeDateKey returns comparable ISO date keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('FIXED BEHAVIOUR: ledger.recordSettlement converts string 500 and updates Meera to ₹732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', 'counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: ledger.recordSettlement rejects zero, negative, and non-numeric amounts', () => {
  for (const amount of [0, -25, 'not-a-number']) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 7, amount, 'cash', '');

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});
