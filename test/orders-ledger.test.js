'use strict';

var test = require('node:test');
var assert = require('node:assert');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function historyDb() {
  return {
    orders: [
      { id: 1001, date: '28/12/2021' },
      { id: 1002, date: '05/01/2022' },
      { id: 1003, date: '30/01/2022' },
      { id: 1004, date: '15/03/2022' }
    ]
  };
}

function customerDb() {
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
    nextSettlementId: 505
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts DD/MM/YYYY strings lexicographically', function () {
  var result = orders.list(historyDb(), {});

  assert.deepStrictEqual(result.map(function (order) { return order.id; }), [1003, 1001, 1004, 1002]);
});

test('CURRENT BEHAVIOUR: YYYY-MM-DD January filter includes other months and years', function () {
  var result = orders.list(historyDb(), {
    from: '2022-01-01',
    to: '2022-01-31'
  });

  assert.deepStrictEqual(result.map(function (order) { return order.id; }), [1003, 1001, 1004, 1002]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO dates to DD/MM/YYYY text', function () {
  assert.strictEqual(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.strictEqual(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates Meera to ₹732.01 balance', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 500, 'upi', 'numeric amount');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement amount concatenates totalSettled and corrupts balance', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON amount');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, '1200500');
  assert.strictEqual(result.customer.balance, -1198067.99);
  assert.strictEqual(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected without mutation', function () {
  [0, -500].forEach(function (amount) {
    var db = customerDb();
    var result = ledger.recordSettlement(db, 1, amount, 'upi', 'invalid amount');

    assert.strictEqual(result.ok, false);
    assert.strictEqual(result.error, 'Settlement amount must be greater than zero');
    assert.strictEqual(db.customers[0].totalSettled, 1200);
    assert.strictEqual(db.customers[0].balance, 1232.01);
    assert.strictEqual(db.settlements.length, 0);
  });
});

test('CURRENT BEHAVIOUR: nonnumeric settlement amount is accepted and produces NaN values', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 'abc', 'upi', 'nonnumeric amount');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, '1200abc');
  assert(Number.isNaN(result.customer.balance));
  assert(Number.isNaN(result.settlement.amount));
});
