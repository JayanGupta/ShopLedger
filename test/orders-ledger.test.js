'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function makeDb() {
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
    settlements: [],
    customers: [{
      id: 2,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('Order list sorts DD/MM/YYYY dates newest first by calendar date', function () {
  assert.deepEqual(orders.list(makeDb()).map(function (order) { return order.id; }), [1008, 1004, 1001]);
});

test('YYYY-MM-DD date-picker range selects only dates within the calendar range', function () {
  var rows = orders.list(makeDb(), { from: '2022-01-01', to: '2022-01-31' });
  assert.deepEqual(rows.map(function (order) { return order.id; }), [1004]);
});

test('normalizeDateKey converts picker dates without calendar validation', function () {
  assert.equal(dates.normalizeDateKey('2022-01-31'), '31/01/2022');
  assert.equal(dates.normalizeDateKey('31/01/2022'), '31/01/2022');
  assert.equal(dates.normalizeDateKey('2022-13-40'), '40/13/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('Numeric settlement 500 updates Meera to ₹732.01 due', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 2, 500, 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('String settlement amount is converted to numeric before updating balance', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 2, '500', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('Zero and negative settlement amounts are rejected', function () {
  [0, -1].forEach(function (amount) {
    var db = customerDb();
    var result = ledger.recordSettlement(db, 2, amount);
    assert.equal(result.ok, false);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.customers[0].totalSettled, 1200);
  });
});

test('Non-numeric settlement amount is rejected without changing the ledger', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 2, 'not-a-number');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});


test('Orders use calendar chronology and settlements validate numeric values', function () {
  var db = makeDb();
  assert.deepEqual(orders.list(db).map(function (order) { return order.id; }), [1008, 1004, 1001]);
  assert.deepEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-01-31' }).map(function (order) { return order.id; }),
    [1004]
  );

  var stringAmountDb = customerDb();
  var stringAmount = ledger.recordSettlement(stringAmountDb, 2, '500', 'cash');
  assert.equal(stringAmount.ok, true);
  assert.equal(stringAmount.customer.totalSettled, 1700);
  assert.equal(stringAmount.customer.balance, 732.01);
  assert.equal(stringAmount.settlement.amount, 500);

  [0, -1, 'not-a-number'].forEach(function (amount) {
    var invalidDb = customerDb();
    var result = ledger.recordSettlement(invalidDb, 2, amount);
    assert.equal(result.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.settlements.length, 0);
  });
});
