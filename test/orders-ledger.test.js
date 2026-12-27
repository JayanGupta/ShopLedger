'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022' },
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' }
    ]
  };
}

function customerDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('FIXED BEHAVIOUR: orders.list sorts DD/MM/YYYY dates chronologically', () => {
  const result = orders.list(orderDb(), {});
  assert.deepEqual(result.map((order) => order.id), [1008, 1004, 1001]);
});

test('FIXED BEHAVIOUR: ISO from/to filters select the inclusive calendar range', () => {
  const from = orders.list(orderDb(), { from: '2022-01-01' });
  const to = orders.list(orderDb(), { to: '2022-02-01' });
  const range = orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-01' });

  assert.deepEqual(from.map((order) => order.id), [1008, 1004]);
  assert.deepEqual(to.map((order) => order.id), [1004, 1001]);
  assert.deepEqual(range.map((order) => order.id), [1004]);
});

test('FIXED BEHAVIOUR: normalizeDateKey returns sortable ISO date keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera to ₹732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement 500 is converted to a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -1]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'invalid');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});

test('FIXED BEHAVIOUR: nonnumeric settlement is rejected without changing the customer', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'cash', 'invalid');

  assert.equal(result.ok, false);
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CORRECT BEHAVIOUR: order dates sort and filter chronologically; settlement strings become numbers', () => {
  const db = orderDb();
  assert.deepEqual(orders.list(db, {}).map((order) => order.id), [1008, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map((order) => order.id), [1008, 1004]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map((order) => order.id), [1004, 1001]);
  assert.deepEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id),
    [1004]
  );
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');

  const settlementDb = customerDb();
  const result = ledger.recordSettlement(settlementDb, 1, '500', 'upi', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -1, 'not-a-number', NaN, true, null, '']) {
    const invalidDb = customerDb();
    const invalid = ledger.recordSettlement(invalidDb, 1, amount, 'cash', 'invalid');
    assert.equal(invalid.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
