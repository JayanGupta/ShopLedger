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

function ledgerDb() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 505
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates chronologically', () => {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map(order => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: orders.list from date picker value filters chronologically', () => {
  const result = orders.list(orderDb(), { from: '2022-02-01' });
  assert.deepEqual(result.map(order => order.id), [1008]);
});

test('CURRENT BEHAVIOUR: orders.list to date picker value filters chronologically', () => {
  const result = orders.list(orderDb(), { to: '2022-02-28' });
  assert.deepEqual(result.map(order => order.id), [1004, 1001]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey changes format but not to a sortable date key', () => {
  assert.equal(dates.normalizeDateKey('2022-02-03'), '03/02/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera to ₹732.01', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'cash received');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement 500 is converted before updating the ledger', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON amount');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without mutation', () => {
  for (const amount of [0, -500]) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'invalid amount');

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without mutation', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'cash', 'invalid number');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('ORDERS AND LEDGER CORRECTNESS: dates sort and filter chronologically; settlements validate numeric amounts', () => {
  assert.deepEqual(orders.list(orderDb()).map(order => order.id), [1008, 1004, 1001]);
  assert.deepEqual(orders.list(orderDb(), { from: '2022-02-01' }).map(order => order.id), [1008]);
  assert.deepEqual(orders.list(orderDb(), { to: '2022-02-28' }).map(order => order.id), [1004, 1001]);

  for (const amount of [500, '500']) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'correct amount');

    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  }

  for (const amount of [0, -500, 'not-a-number']) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'invalid amount');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

