'use strict';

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

function settlementDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 1,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('orders.list sorts DD/MM/YYYY dates newest first by real date', function () {
  var result = orders.list(ordersDb());
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('orders.list from picker date filters DD/MM/YYYY dates correctly', function () {
  var result = orders.list(ordersDb(), { from: '2022-01-01' });
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022', '30/01/2022'
  ]);
});

test('orders.list to picker date filters DD/MM/YYYY dates correctly', function () {
  var result = orders.list(ordersDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('orders.list combined picker date range includes boundary dates', function () {
  var result = orders.list(ordersDb(), { from: '2022-01-01', to: '2022-02-01' });
  assert.deepEqual(result.map(function (order) { return order.date; }), ['30/01/2022']);
});

test('dates.normalizeDateKey reformats picker dates and leaves other strings alone', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-3-5'), '5/3/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey(null), '');
});

test('ledger.recordSettlement with numeric amount reduces customer balance', function () {
  var db = settlementDb();
  var result = ledger.recordSettlement(db, 1, 500, 'cash');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('ledger.recordSettlement treats string amount as a number', function () {
  var db = settlementDb();
  var result = ledger.recordSettlement(db, 1, '500', 'cash');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('ledger.recordSettlement rejects zero and negative amounts', function () {
  [0, -500].forEach(function (amount) {
    var result = ledger.recordSettlement(settlementDb(), 1, amount, 'cash');
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  });
});

test('ledger.recordSettlement rejects invalid amounts without changing ledger data', function () {
  ['abc', true, null].forEach(function (amount) {
    var db = settlementDb();
    var result = ledger.recordSettlement(db, 1, amount, 'cash');

    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  });
});
