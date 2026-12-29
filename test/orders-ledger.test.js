'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function makeOrderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022', customer: 'March Customer', status: 'completed' },
      { id: 2, date: '30/01/2022', customer: 'January Customer', status: 'completed' },
      { id: 3, date: '28/12/2021', customer: 'December Customer', status: 'completed' }
    ]
  };
}

function makeLedgerDb() {
  return {
    nextSettlementId: 10,
    customers: [{
      id: 41,
      name: 'Characterization Customer',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      creditLimit: 5000,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('REGRESSION: orders.list sorts mixed DD/MM/YYYY dates chronologically, newest first', function () {
  const result = orders.list(makeOrderDb(), {});
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('REGRESSION: orders.list from YYYY-MM-DD includes that date and later dates', function () {
  const result = orders.list(makeOrderDb(), { from: '2022-01-30' });
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022',
    '30/01/2022'
  ]);
});

test('REGRESSION: orders.list to YYYY-MM-DD includes that date and earlier dates', function () {
  const result = orders.list(makeOrderDb(), { to: '2022-03-15' });
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts YYYY-MM-DD into DD/MM/YYYY text', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement accepts numeric 500 and updates the customer balance', function () {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 41, 500, 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements.length, 1);
});

test('REGRESSION: ledger.recordSettlement rejects numeric string "500" without mutating the ledger', function () {
  const db = makeLedgerDb();
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 41, '500', 'upi');

  assert.equal(result.ok, false);
  assert.match(result.error, /finite number greater than zero/);
  assert.equal(db.customers[0].totalSettled, before.customers[0].totalSettled);
  assert.equal(db.customers[0].balance, before.customers[0].balance);
  assert.deepEqual(db.settlements, before.settlements);
  assert.deepEqual(db, before);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero, negative and non-numeric amounts', function () {
  for (const amount of [0, -1, 'not-a-number']) {
    const db = makeLedgerDb();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 41, amount, 'upi');

    assert.equal(result.ok, false, 'amount ' + String(amount) + ' should be rejected');
    assert.match(result.error, /finite number greater than zero/);
    assert.deepEqual(db, before);
  }
});
