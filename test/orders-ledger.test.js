'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022', customer: 'March' },
      { id: 2, date: '30/01/2022', customer: 'January' },
      { id: 3, date: '28/12/2021', customer: 'December' }
    ]
  };
}

function customerDb() {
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
  const result = orders.list(orderDb(), {});
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: orders.list includes dates on or after the YYYY-MM-DD from filter', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01' });
  assert.deepEqual(result.map((order) => order.id), [1, 2]);
});

test('FIXED BEHAVIOUR: orders.list includes dates on or before the YYYY-MM-DD to filter', () => {
  const result = orders.list(orderDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.id), [2, 3]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey changes YYYY-MM-DD to DD/MM/YYYY without date validation', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('31-99-2022'), '2022/99/31');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement handles numeric amount 500 correctly', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: ledger.recordSettlement adds a numeric string as a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'JSON amount');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero and negative numeric amounts', () => {
  for (const amount of [0, -500]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 7, amount, 'cash', 'invalid');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('FIXED BEHAVIOUR: ledger.recordSettlement rejects non-numeric strings without mutation', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', 'invalid');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIX TARGET: orders.list sorts by real date and filters inclusive YYYY-MM-DD range', () => {
  const db = orderDb();
  assert.deepEqual(orders.list(db, {}).map((order) => order.id), [1, 2, 3]);
  assert.deepEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id),
    [2]
  );
});

test('FIX TARGET: ledger.recordSettlement converts string amounts and rejects invalid amounts', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'JSON amount');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -500, 'not-a-number']) {
    const invalidDb = customerDb();
    const invalid = ledger.recordSettlement(invalidDb, 7, amount, 'upi', 'invalid');
    assert.equal(invalid.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
