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

function customerDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 1000,
      totalBilled: 1432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates chronologically', function () {
  var result = orders.list(orderDb());
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('FIXED BEHAVIOUR: orders.list applies YYYY-MM-DD from filter chronologically', function () {
  var result = orders.list(orderDb(), { from: '2022-02-01' });
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022'
  ]);
});

test('FIXED BEHAVIOUR: orders.list applies YYYY-MM-DD to filter chronologically', function () {
  var result = orders.list(orderDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey rewrites YYYY-MM-DD but leaves DD/MM/YYYY unchanged', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement subtracts numeric 500 from Meera balance', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 500, 'upi', '');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: ledger.recordSettlement converts string "500" to a number', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, '500', 'upi', '');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero without changing the customer', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 0, 'upi', '');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects a negative amount without changing the customer', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, -1, 'upi', '');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: ledger.recordSettlement rejects non-numeric text without changing the customer', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', '');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('FIXED BEHAVIOUR: orders.list sorts real dates and filters the date-picker range', function () {
  var db = orderDb();
  assert.deepEqual(orders.list(db).map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map(function (order) { return order.date; }), [
    '15/03/2022'
  ]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map(function (order) { return order.date; }), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('FIXED BEHAVIOUR: ledger.recordSettlement converts numeric strings and rejects non-numeric amounts', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, '500', 'upi', '');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  var invalidDb = customerDb();
  var invalid = ledger.recordSettlement(invalidDb, 7, 'not-a-number', 'upi', '');
  assert.equal(invalid.ok, false);
  assert.equal(invalidDb.customers[0].totalSettled, 1200);
  assert.equal(invalidDb.customers[0].balance, 1232.01);
  assert.equal(invalidDb.settlements.length, 0);
});

