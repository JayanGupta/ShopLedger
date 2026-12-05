'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function fixtureCustomer() {
  return {
    id: 1,
    name: 'Meera Joshi',
    openingBalance: 450,
    totalBilled: 1982.01,
    totalSettled: 1200,
    balance: 1232.01,
    creditLimit: 5000
  };
}

test('orders.list sorts Indian dates newest first', function () {
  var db = { orders: [
    { id: 1008, date: '15/03/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1001, date: '28/12/2021' }
  ] };

  assert.deepEqual(orders.list(db).map(function (order) { return order.id; }), [1008, 1004, 1001]);
});

test('YYYY-MM-DD date-picker filters match chronological dates', function () {
  var db = { orders: [
    { id: 1008, date: '15/03/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1001, date: '28/12/2021' }
  ] };

  assert.equal(dates.normalizeDateKey('2022-02-01'), '01/02/2022');
  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-02-28' }).map(function (order) {
    return order.id;
  }), []);
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map(function (order) {
    return order.id;
  }), [1008]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey keeps DD/MM/YYYY strings unchanged', function () {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-02-28'), '28/02/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement amounts update Meera to ₹732.01 due', function () {
  var customer = fixtureCustomer();
  var result = ledger.recordSettlement({ customers: [customer], settlements: [], nextSettlementId: 501 }, 1, 500, 'cash', 'test');

  assert.equal(result.ok, true);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('zero and negative settlements are rejected', function () {
  [0, -1].forEach(function (amount) {
    var customer = fixtureCustomer();
    var result = ledger.recordSettlement({ customers: [customer], settlements: [], nextSettlementId: 501 }, 1, amount);
    assert.equal(result.ok, false);
    assert.equal(customer.totalSettled, 1200);
    assert.equal(customer.balance, 1232.01);
  });
});

test('orders.list sorts newest first chronologically and filters YYYY-MM-DD ranges accurately', function () {
  var db = { orders: [
    { id: 1004, date: '30/01/2022' },
    { id: 1001, date: '28/12/2021' },
    { id: 1008, date: '15/03/2022' }
  ] };

  assert.deepEqual(orders.list(db).map(function (order) { return order.id; }), [1008, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-02-28' }).map(function (order) {
    return order.id;
  }), []);
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map(function (order) {
    return order.id;
  }), [1008]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map(function (order) {
    return order.id;
  }), [1004]);
});

test('ledger.recordSettlement coerces numeric strings and rejects invalid amounts', function () {
  var customer = fixtureCustomer();
  var result = ledger.recordSettlement({ customers: [customer], settlements: [], nextSettlementId: 501 }, 1, '500', 'cash', 'test');

  assert.equal(result.ok, true);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  ['not-a-number', '', '   ', NaN, Infinity, 0, -50].forEach(function (bad) {
    var c = fixtureCustomer();
    var res = ledger.recordSettlement({ customers: [c], settlements: [], nextSettlementId: 501 }, 1, bad);
    assert.equal(res.ok, false);
    assert.equal(c.totalSettled, 1200);
    assert.equal(c.balance, 1232.01);
  });
});
