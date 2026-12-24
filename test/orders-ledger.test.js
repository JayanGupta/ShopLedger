'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' },
      { id: 1008, date: '15/03/2022' }
    ]
  };
}

function customerDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Meera Joshi',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts newest-first by calendar date', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map((order) => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: orders.list from date picker filter includes dates on or after the date', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01' });
  assert.deepEqual(result.map((order) => order.id), [1008, 1004]);
});

test('CURRENT BEHAVIOUR: orders.list to date picker filter includes dates on or before the date', () => {
  const result = orders.list(orderDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.id), [1004, 1001]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey converts ISO input to DD/MM/YYYY text', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement updates Meera balance to 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: numeric-string settlement is converted before updating balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.customer.totalSettled, 'number');
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected', () => {
  for (const amount of [0, -1]) {
    const result = ledger.recordSettlement(customerDb(), 7, amount, 'cash', 'payment');
    assert.equal(result.ok, false);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without changing totals', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash', 'payment');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders use real dates and string settlements produce valid numeric balances', () => {
  const db = orderDb();
  assert.deepEqual(orders.list(db).map((order) => order.id), [1008, 1004, 1001]);
  assert.deepEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id),
    [1004]
  );

  const customerData = customerDb();
  const settlement = ledger.recordSettlement(customerData, 7, '500', 'cash', 'payment');
  assert.equal(settlement.ok, true);
  assert.equal(settlement.customer.totalSettled, 1700);
  assert.equal(settlement.customer.balance, 732.01);
  assert.equal(settlement.settlement.amount, 500);
  assert.equal(typeof settlement.customer.totalSettled, 'number');

  for (const amount of [0, -10, 'not-a-number', '', NaN, Infinity, true, {}]) {
    const invalidDb = customerDb();
    const invalid = ledger.recordSettlement(invalidDb, 7, amount, 'cash', 'payment');
    assert.equal(invalid.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
