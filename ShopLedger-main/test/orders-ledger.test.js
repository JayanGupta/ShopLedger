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
    customers: [{ id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [], nextSettlementId: 501
  };
}

function ids(list) {
  return list.map(function (order) { return order.id; });
}

test('CURRENT BEHAVIOUR: list sorts by newest calendar date', function () {
  var db = orderDb();
  assert.deepEqual(ids(orders.list(db)), [1, 2, 3]);
  assert.deepEqual(ids(db.orders), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: ISO range filters by calendar date', function () {
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-28' })), [2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first text', function () {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('30/01/2022'), '30/01/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces balance', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement is added numerically', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', function () {
  [0, -500].forEach(function (amount) {
    var db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerDb());
  });
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, customerDb());
});

test('Orders are sorted newest first and filtered by calendar date', function () {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-28' })), [2]);
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2021-12-28', to: '2022-01-30' })), [2, 3]);
});

test('Numeric and string settlements both reduce the balance by 500', function () {
  [500, '500'].forEach(function (amount) {
    var db = customerDb();
    var result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  });
});

test('Invalid settlements are rejected without changing the ledger', function () {
  [0, -500, 'abc', '', ' ', Infinity, NaN, null].forEach(function (amount) {
    var db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerDb());
  });
});
