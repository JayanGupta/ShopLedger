'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');

var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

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
    settlements: [],
    customers: [{
      id: 10,
      name: 'Meera',
      openingBalance: 432.01,
      totalBilled: 2000,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('CORRECT BEHAVIOUR: orders use chronological dates and settlements normalize valid numbers', function () {
  var db = orderDb();
  var newestFirst = orders.list(db);
  assert.deepEqual(newestFirst.map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list(db, { from: '2022-03-16' }), []);
  assert.deepEqual(orders.list(db, { to: '2022-03-14' }).map(function (order) { return order.date; }), [
    '30/01/2022', '28/12/2021'
  ]);

  var settledDb = ledgerDb();
  var settled = ledger.recordSettlement(settledDb, 10, '500', 'upi', 'JSON string amount');
  assert.equal(settled.ok, true);
  assert.equal(settled.customer.totalSettled, 1700);
  assert.equal(settled.customer.balance, 732.01);

  ['nope', 0, -1, NaN, Infinity].forEach(function (amount) {
    var invalidDb = ledgerDb();
    var result = ledger.recordSettlement(invalidDb, 10, amount, 'upi', '');
    assert.equal(result.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  });
});

test('CORRECT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', function () {
  var result = orders.list(orderDb());
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('CORRECT BEHAVIOUR: YYYY-MM-DD from filter compares chronological dates', function () {
  var result = orders.list(orderDb(), { from: '2022-03-16' });
  assert.deepEqual(result.map(function (order) { return order.date; }), []);
});

test('CORRECT BEHAVIOUR: YYYY-MM-DD to filter includes only dates through the bound', function () {
  var result = orders.list(orderDb(), { to: '2022-03-14' });
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts picker dates and otherwise preserves trimmed input', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('2022-3'), '2022-3');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates totals and balance arithmetically', function () {
  var db = ledgerDb();
  var result = ledger.recordSettlement(db, 10, 500, 'cash', 'counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('CORRECT BEHAVIOUR: string settlement amount is converted before updating totals', function () {
  var db = ledgerDb();
  var result = ledger.recordSettlement(db, 10, '500', 'upi', 'JSON string amount');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without changing customer or settlements', function () {
  var db = ledgerDb();
  var result = ledger.recordSettlement(db, 10, 0, 'upi', '');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without changing customer or settlements', function () {
  var db = ledgerDb();
  var result = ledger.recordSettlement(db, 10, -25, 'upi', '');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CORRECT BEHAVIOUR: non-numeric settlement string is rejected without ledger changes', function () {
  var db = ledgerDb();
  var result = ledger.recordSettlement(db, 10, 'nope', 'upi', '');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
