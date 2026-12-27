var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function history(filters) {
  var db = { orders: [
    { date: '15/03/2022' },
    { date: '28/12/2021' },
    { date: '30/01/2022' }
  ] };
  return orders.list(db, filters).map(function (order) { return order.date; });
}

test('CURRENT BEHAVIOUR: newest date first', function () {
  assert.deepEqual(history(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: from includes January 30 and later', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
});

test('CURRENT BEHAVIOUR: to includes January 30 and earlier', function () {
  assert.deepEqual(history({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: inclusive January to March range', function () {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('CURRENT BEHAVIOUR: year-first date keys', function () {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: April fiscal year boundary', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

function account() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 505
  };
}

test('CURRENT BEHAVIOUR: numeric 500', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string 500 adds numerically', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

function assertRejected(amount) {
  var db = account();
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: rejects zero', function () {
  assertRejected(0);
  assertRejected('0');
});

test('CURRENT BEHAVIOUR: rejects negatives', function () {
  assertRejected(-500);
  assertRejected('-500');
});

test('CURRENT BEHAVIOUR: rejects non-numeric text', function () {
  assertRejected('abc');
});

test('History includes both endpoints across years, newest first', function () {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }),
    ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('String and numeric payments produce the same balance and settlement', function () {
  [500, '500'].forEach(function (amount) {
    var db = account();
    var result = ledger.recordSettlement(db, '1', amount);
    assert.equal(result.ok, true);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(db.settlements.length, 1);
    assert.equal(db.settlements[0].amount, 500);
    assert.equal(db.nextSettlementId, 506);
  });
});

test('Invalid payments leave balances, settlements and IDs untouched', function () {
  ['500abc', NaN, Infinity, 'Infinity', null, undefined, '', ' ', true, [500], {}]
    .forEach(assertRejected);
});

test('Payments must be representable in whole paise', function () {
  assertRejected('0.001');
  assertRejected(1e308);
  var db = account();
  var result = ledger.recordSettlement(db, 1, '12.34');
  assert.equal(result.settlement.amount, 12.34);
  assert.equal(result.customer.balance, 1219.67);
});
