var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function ordersDb() {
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
    customers: [{ id: 7, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first by calendar date', function () {
  assert.deepEqual(orders.list(ordersDb()).map(function (order) { return order.id; }), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list includes dates on or after the YYYY-MM-DD from filter', function () {
  assert.deepEqual(orders.list(ordersDb(), { from: '2022-01-30' }).map(function (order) { return order.id; }), [1, 2]);
});

test('CURRENT BEHAVIOUR: orders.list includes dates on or before the YYYY-MM-DD to filter', function () {
  assert.deepEqual(orders.list(ordersDb(), { to: '2022-03-15' }).map(function (order) { return order.id; }), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey returns a padded sortable YYYY-MM-DD key', function () {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-3-5'), '2022-03-05');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('15/04/2022'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement subtracts 500 from the customer balance', function () {
  var db = ledgerDb();
  var result = ledger.recordSettlement(db, 7, 500, 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement is converted to a number before updating the balance', function () {
  var db = ledgerDb();
  var result = ledger.recordSettlement(db, 7, '500', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected without changing the customer', function () {
  [0, -5].forEach(function (amount) {
    var db = ledgerDb();
    var result = ledger.recordSettlement(db, 7, amount, 'cash');
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.settlements.length, 0);
  });
});

test('CURRENT BEHAVIOUR: non-numeric settlement amount is rejected without changing the customer', function () {
  var db = ledgerDb();
  var result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash');
  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, undefined);
  assert.equal(db.settlements.length, 0);
});

test('orders use real date ranges and settlements use validated numeric amounts', function () {
  var db = ordersDb();
  assert.deepEqual(orders.list(db).map(function (order) { return order.id; }), [1, 2, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-01-30', to: '2022-03-15' }).map(function (order) {
    return order.id;
  }), [1, 2]);

  db = ledgerDb();
  var result = ledger.recordSettlement(db, 7, '500', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);

  [0, -5, 'not-a-number', '', true].forEach(function (amount) {
    var invalidDb = ledgerDb();
    var invalidResult = ledger.recordSettlement(invalidDb, 7, amount, 'cash');
    assert.equal(invalidResult.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.settlements.length, 0);
  });
});
