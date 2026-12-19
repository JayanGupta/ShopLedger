var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

var march = '15/03/2022';
var january = '30/01/2022';
var december = '28/12/2021';

function history(filters) {
  var db = { orders: [march, december, january].map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 1
  };
}

test('Same date sorts by descending numeric order id', function () {
  var db = { orders: [9, 11, 10].map(id => ({ id, date: march })) };
  assert.deepEqual(orders.list(db).map(order => order.id), [11, 10, 9]);
});

test('March 15 belongs to FY21-22 in both formats', function () {
  assert.equal(dates.getFiscalYear(march), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-03-15'), 'FY21-22');
});

test('April 1 starts FY22-23 in both formats', function () {
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('Newest orders first', function () {
  assert.deepEqual(history(), [march, january, december]);
});

test('Orders from January 30', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
});

test('Orders through March 15', function () {
  assert.deepEqual(history({ to: '2022-03-15' }), [march, january, december]);
});

test('Orders January to March', function () {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
});

test('CURRENT BEHAVIOUR: day-first keys', function () {
  assert.equal(dates.normalizeDateKey(march), march);
  assert.equal(dates.normalizeDateKey('2022-03-15'), march);
});

test('CURRENT BEHAVIOUR: numeric 500', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('String 500 updates numeric totals', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

[0, -500].forEach(function (amount) {
  test('CURRENT BEHAVIOUR: reject ' + amount, function () {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});

test('Reject non-numeric text', function () {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, account());
});

test('December through March is inclusive and newest first', function () {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }), [march, january, december]);
});

test('string payment leaves Meera with 732.01', function () {
  var db = account();
  ledger.recordSettlement(db, 1, '500');
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
});

test('reject invalid amounts without changing the account', function () {
  [true, [500], 'Infinity', ' '].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});

['abc', '500abc', NaN, Infinity, 0, -500].forEach(function (amount) {
  test('Reject ' + amount + ' and preserve settlement history', function () {
    var db = account();
    ledger.recordSettlement(db, 1, 100);
    var before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  });
});
