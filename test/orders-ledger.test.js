'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function sampleOrders() {
  return {
    orders: [
      { id: 15, date: '15/03/2022' },
      { id: 30, date: '30/01/2022' },
      { id: 28, date: '28/12/2021' }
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
    nextSettlementId: 505,
    settlements: []
  };
}

test('orders.list sorts mixed DD/MM/YYYY dates newest first by calendar date', function () {
  assert.deepEqual(orders.list(sampleOrders()).map(function (o) { return o.id; }), [15, 30, 28]);
});

test('YYYY-MM-DD from filter includes orders on and after that calendar date', function () {
  assert.deepEqual(
    orders.list(sampleOrders(), { from: '2022-01-30' }).map(function (o) { return o.id; }),
    [15, 30]
  );
});

test('YYYY-MM-DD to filter includes orders on and before that calendar date', function () {
  assert.deepEqual(
    orders.list(sampleOrders(), { to: '2022-01-30' }).map(function (o) { return o.id; }),
    [30, 28]
  );
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO dates but leaves DMY strings unchanged', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 reduces Meera balance to 732.01', function () {
  var db = meeraDb();
  var result = ledger.recordSettlement(db, 1, 500, 'upi', 'test');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string settlement 500 is treated as a number and updates Meera balance', function () {
  var db = meeraDb();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'test');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without ledger changes', function () {
  [0, -25].forEach(function (amount) {
    var db = meeraDb();
    var result = ledger.recordSettlement(db, 1, amount, 'upi', 'test');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  });
});

test('non-numeric settlement is rejected without changing ledger values', function () {
  var db = meeraDb();
  var result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', 'test');

  assert.equal(result.ok, false);
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: order dates sort and filter by real date, and settlement strings are numeric', function () {
  var sortedIds = orders.list(sampleOrders()).map(function (o) { return o.id; });
  var fromIds = orders.list(sampleOrders(), { from: '2022-01-30' }).map(function (o) { return o.id; });
  var toIds = orders.list(sampleOrders(), { to: '2022-01-30' }).map(function (o) { return o.id; });
  var settlementDb = meeraDb();
  var settlement = ledger.recordSettlement(settlementDb, 1, '500', 'upi', 'test');
  var invalidDb = meeraDb();
  var invalid = ledger.recordSettlement(invalidDb, 1, 'not-a-number', 'upi', 'test');

  assert.deepEqual({
    sortedIds: sortedIds,
    fromIds: fromIds,
    toIds: toIds,
    settlement: {
      ok: settlement.ok,
      totalSettled: settlement.customer.totalSettled,
      balance: settlement.customer.balance
    },
    invalid: {
      ok: invalid.ok,
      totalSettled: invalidDb.customers[0].totalSettled,
      balance: invalidDb.customers[0].balance,
      settlementCount: invalidDb.settlements.length
    }
  }, {
    sortedIds: [15, 30, 28],
    fromIds: [15, 30],
    toIds: [30, 28],
    settlement: { ok: true, totalSettled: 1700, balance: 732.01 },
    invalid: { ok: false, totalSettled: 1200, balance: 1232.01, settlementCount: 0 }
  });
});
