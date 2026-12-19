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

function meeraDb() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts orders newest first by calendar date', function () {
  const result = orders.list(orderDb());
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: orders.list applies YYYY-MM-DD picker ranges by calendar date', function () {
  const db = orderDb();
  const fromOnly = orders.list(db, { from: '2022-02-01' });
  const toOnly = orders.list(db, { to: '2022-02-28' });
  const range = orders.list(db, { from: '2022-02-01', to: '2022-02-28' });

  assert.deepEqual(fromOnly.map(function (order) { return order.date; }), [
    '15/03/2022'
  ]);
  assert.deepEqual(toOnly.map(function (order) { return order.date; }), [
    '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(range, []);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts picker dates to DD/MM/YYYY', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 2022-01-30 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey('28/12/2021'), '28/12/2021');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates Meera balance correctly', function () {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'Cash payment');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('CURRENT BEHAVIOUR: numeric-string settlement amount is treated as a number', function () {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'JSON amount');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected', function () {
  for (const amount of [0, -500]) {
    const db = meeraDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'Invalid amount');
    assert.equal(result.ok, false);
    assert.match(result.error, /greater than zero/);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement amount is rejected without changing balance', function () {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'cash', 'Invalid text');

  assert.equal(result.ok, false);
  assert.match(result.error, /greater than zero/);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIX EXPECTED BEHAVIOUR: orders sort and filter by real calendar dates', function () {
  const db = {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' },
      { id: 4, date: '12/02/2022' }
    ]
  };

  assert.deepEqual(orders.list(db).map(function (order) { return order.date; }), [
    '15/03/2022', '12/02/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map(function (order) { return order.date; }), [
    '15/03/2022', '12/02/2022'
  ]);
  assert.deepEqual(orders.list(db, { to: '2022-02-28' }).map(function (order) { return order.date; }), [
    '12/02/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-02-28' }).map(function (order) { return order.date; }), [
    '12/02/2022'
  ]);
});

test('FIX EXPECTED BEHAVIOUR: numeric-string settlements update balance and invalid amounts are rejected', function () {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'JSON amount');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -500, 'not-a-number']) {
    const invalidDb = meeraDb();
    const invalid = ledger.recordSettlement(invalidDb, 1, amount, 'cash', 'Invalid amount');
    assert.equal(invalid.ok, false);
    assert.match(invalid.error, /greater than zero/);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
