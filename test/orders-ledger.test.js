'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    { id: 1, date: '15/03/2022', status: 'completed' },
    { id: 2, date: '30/01/2022', status: 'completed' },
    { id: 3, date: '28/12/2021', status: 'completed' }
  ] };
}

function customerDb() {
  return {
    nextSettlementId: 505,
    settlements: [],
    customers: [{
      id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01
    }]
  };
}

test('CURRENT BEHAVIOUR: normalizeDateKey converts picker ISO strings to DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 2022-01-30 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey('28/12/2021'), '28/12/2021');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map(order => order.date), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD from/to filters compare calendar dates inclusively', () => {
  const db = orderDb();
  assert.deepEqual(orders.list(db, { from: '2022-01-30' }).map(o => o.date), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(orders.list(db, { to: '2022-01-30' }).map(o => o.date), ['30/01/2022', '28/12/2021']);
  assert.deepEqual(orders.list(db, { from: '2022-01-30', to: '2022-03-15' }).map(o => o.date), ['15/03/2022', '30/01/2022']);
});

test('CURRENT BEHAVIOUR: numeric settlement 500 reduces Meera balance to 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement "500" is converted to a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without updates', () => {
  for (const amount of [0, -1]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});

test('FIXED BEHAVIOUR: non-numeric settlement string is rejected without updates', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CORRECT BEHAVIOUR: orders.list sorts dates newest first by calendar date', () => {
  assert.deepEqual(orders.list(orderDb()).map(o => o.date), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('CORRECT BEHAVIOUR: picker from/to filters include dates within the requested range', () => {
  const db = orderDb();
  assert.deepEqual(orders.list(db, { from: '2022-01-30' }).map(o => o.date), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(orders.list(db, { to: '2022-01-30' }).map(o => o.date), ['30/01/2022', '28/12/2021']);
  assert.deepEqual(orders.list(db, { from: '2022-01-30', to: '2022-03-15' }).map(o => o.date), ['15/03/2022', '30/01/2022']);
});

test('CORRECT BEHAVIOUR: settlement string is numeric and invalid amounts are rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -1, 'abc', '']) {
    const invalidDb = customerDb();
    assert.equal(ledger.recordSettlement(invalidDb, 1, amount).ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
