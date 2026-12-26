'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1001, date: '28/12/2021', status: 'completed' },
      { id: 1004, date: '30/01/2022', status: 'completed' },
      { id: 1008, date: '15/03/2022', status: 'completed' }
    ]
  };
}

function customerDb() {
  return {
    nextSettlementId: 505,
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

test('Orders.list returns newest orders first by calendar date', function () {
  var result = orders.list(orderDb());
  assert.deepStrictEqual(result.map(function (order) { return order.id; }), [1008, 1004, 1001]);
});

test('Orders.list applies YYYY-MM-DD date-picker filters to DD/MM/YYYY orders', function () {
  var db = orderDb();
  var fromOnly = orders.list(db, { from: '2022-01-01' });
  var toOnly = orders.list(db, { to: '2022-02-01' });
  var range = orders.list(db, { from: '2022-01-01', to: '2022-03-15' });

  assert.deepStrictEqual(fromOnly.map(function (order) { return order.id; }), [1008, 1004]);
  assert.deepStrictEqual(toOnly.map(function (order) { return order.id; }), [1004, 1001]);
  assert.deepStrictEqual(range.map(function (order) { return order.id; }), [1008, 1004]);
});

test('dates.normalizeDateKey returns a sortable ISO date for both formats', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('28/12/2021'), '2021-12-28');
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.getFiscalYear('2022-03-15'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('Numeric settlement 500 updates Meera balance to 732.01', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 500, 'upi', 'test numeric settlement');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('String settlement "500" is converted to a number before updating balance', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'test string settlement');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('Zero, negative and non-numeric settlement amounts are rejected without mutation', function () {
  var zeroDb = customerDb();
  var zero = ledger.recordSettlement(zeroDb, 1, 0, 'cash', 'zero');
  assert.equal(zero.ok, false);
  assert.equal(zeroDb.customers[0].totalSettled, 1200);

  var negativeDb = customerDb();
  var negative = ledger.recordSettlement(negativeDb, 1, -50, 'cash', 'negative');
  assert.equal(negative.ok, false);
  assert.equal(negativeDb.customers[0].totalSettled, 1200);

  var invalidDb = customerDb();
  var invalid = ledger.recordSettlement(invalidDb, 1, 'not-money', 'cash', 'invalid');
  assert.equal(invalid.ok, false);
  assert.equal(invalidDb.customers[0].totalSettled, 1200);
  assert.equal(invalidDb.customers[0].balance, 1232.01);
  assert.equal(invalidDb.settlements.length, 0);
});

test('Orders use real calendar dates for newest-first sorting and YYYY-MM-DD filters', function () {
  var db = orderDb();
  var all = orders.list(db);
  var januaryAndLater = orders.list(db, { from: '2022-01-01' });
  var throughJanuary = orders.list(db, { to: '2022-02-01' });
  var range = orders.list(db, { from: '2022-01-01', to: '2022-03-15' });

  assert.deepStrictEqual(all.map(function (order) { return order.id; }), [1008, 1004, 1001]);
  assert.deepStrictEqual(januaryAndLater.map(function (order) { return order.id; }), [1008, 1004]);
  assert.deepStrictEqual(throughJanuary.map(function (order) { return order.id; }), [1004, 1001]);
  assert.deepStrictEqual(range.map(function (order) { return order.id; }), [1008, 1004]);
});

test('Settlement amounts normalize numeric strings and reject invalid values', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'corrected string settlement');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  [0, -50, 'not-money'].forEach(function (amount) {
    var invalidDb = customerDb();
    var invalid = ledger.recordSettlement(invalidDb, 1, amount, 'cash', 'invalid settlement');
    assert.equal(invalid.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  });
});
