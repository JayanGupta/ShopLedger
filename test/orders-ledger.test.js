var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function orderData() {
  return { orders: [
    { id: 1008, date: '15/03/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1001, date: '28/12/2021' }
  ] };
}

function ids(list) {
  return list.map(function (order) { return order.id; });
}

function customerData() {
  return {
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [], nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: orders sort chronologically', function () {
  assert.deepEqual(ids(orders.list(orderData())), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: date-picker ranges compare chronologically', function () {
  assert.deepEqual(ids(orders.list(orderData(), { from: '2022-01-30', to: '2022-03-15' })), [1008, 1004]);
  assert.deepEqual(ids(orders.list(orderData(), { from: '2022-02-01', to: '2022-03-31' })), [1008]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns ISO date keys', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('31/02/2022'), '');
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement updates the balance', function () {
  var db = customerData();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement updates totalSettled numerically', function () {
  var db = customerData();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', function () {
  [0, -500].forEach(function (amount) {
    var db = customerData();
    var result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  });
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', function () {
  var db = customerData();
  var result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('Order history uses chronological order and inclusive date ranges', function () {
  assert.deepEqual(ids(orders.list(orderData())), [1008, 1004, 1001]);
  assert.deepEqual(ids(orders.list(orderData(), { from: '2022-01-30', to: '2022-03-15' })), [1008, 1004]);
  assert.deepEqual(ids(orders.list(orderData(), { from: '2022-02-01', to: '2022-03-31' })), [1008]);
});

test('Numeric and string settlements produce the same balance', function () {
  [500, '500'].forEach(function (amount) {
    var db = customerData();
    var result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  });
});

test('Invalid settlement amounts leave the ledger unchanged', function () {
  [0, -500, 'abc', '', null, Infinity, NaN].forEach(function (amount) {
    var db = customerData();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  });
});
