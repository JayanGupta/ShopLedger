'use strict';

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
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('orders.list sorts mixed DD/MM/YYYY dates newest first', function () {
  var result = orders.list(orderDb());
  assert.deepEqual(result.map(function (o) { return o.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('orders.list from filter includes dates on or after the YYYY-MM-DD boundary', function () {
  var result = orders.list(orderDb(), { from: '2022-01-30' });
  assert.deepEqual(result.map(function (o) { return o.date; }), ['15/03/2022', '30/01/2022']);
});

test('orders.list to filter includes dates on or before the YYYY-MM-DD boundary', function () {
  var result = orders.list(orderDb(), { to: '2022-03-15' });
  assert.deepEqual(result.map(function (o) { return o.date; }), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey only swaps three hyphen-separated parts', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-3-5'), '5/3/2022');
  assert.equal(dates.normalizeDateKey('2022-03'), '2022-03');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement of 500 reduces Meera balance to 732.01', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 500, 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string settlement of "500" is added numerically to customer totals', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, '500', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without changing customer totals', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 0, 'cash');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without changing customer totals', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, -500, 'cash');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('nonnumeric settlement is rejected without changing customer totals', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders sort by real date, date filters are inclusive, and settlement strings become numbers', function () {
  var result = orders.list(orderDb());
  assert.deepEqual(result.map(function (o) { return o.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list(orderDb(), { from: '2022-01-30' }).map(function (o) { return o.date; }), [
    '15/03/2022', '30/01/2022'
  ]);
  assert.deepEqual(orders.list(orderDb(), { to: '2022-03-15' }).map(function (o) { return o.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);

  var db = customerDb();
  var settlement = ledger.recordSettlement(db, 7, '500', 'cash');
  assert.equal(settlement.ok, true);
  assert.equal(settlement.customer.totalSettled, 1700);
  assert.equal(settlement.customer.balance, 732.01);
  assert.equal(settlement.settlement.amount, 500);
});
