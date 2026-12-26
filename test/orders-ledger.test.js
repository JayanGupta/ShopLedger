var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function customerDb() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    nextSettlementId: 1,
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: orders sort by descending calendar date', function () {
  assert.deepEqual(orders.list(orderDb()).map(function (o) { return o.id; }), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: picker bounds use calendar dates', function () {
  assert.deepEqual(orders.list(orderDb(), { from: '2022-01-30' }).map(function (o) { return o.id; }), [1, 2]);
  assert.deepEqual(orders.list(orderDb(), { to: '2022-03-15' }).map(function (o) { return o.id; }), [1, 2, 3]);
  assert.deepEqual(orders.list(orderDb(), { from: '2022-01-30', to: '2022-03-15' }).map(function (o) { return o.id; }), [1, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first text', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('invalid'), 'invalid');
});

test('CURRENT BEHAVIOUR: numeric settlement subtracts 500', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement updates numeric totalSettled', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', function () {
  [0, -1].forEach(function (amount) {
    var db = customerDb();
    var result = ledger.recordSettlement(db, 1, amount);
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  });
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders use chronological order and inclusive picker bounds', function () {
  assert.deepEqual(orders.list(orderDb()).map(function (o) { return o.id; }), [1, 2, 3]);
  assert.deepEqual(orders.list(orderDb(), { from: '2022-01-30', to: '2022-03-15' }).map(function (o) { return o.id; }), [1, 2]);
});

test('settlements accept numeric strings and reject invalid amounts', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  [0, -1, 'abc', '', null, Infinity].forEach(function (amount) {
    var fresh = customerDb();
    assert.equal(ledger.recordSettlement(fresh, 1, amount).ok, false);
    assert.equal(fresh.customers[0].balance, 1232.01);
    assert.equal(fresh.settlements.length, 0);
  });
});
