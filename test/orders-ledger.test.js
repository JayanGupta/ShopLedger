var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

var march = '15/03/2022';
var january = '30/01/2022';
var december = '28/12/2021';

function history(filters) {
  var db = { orders: [{ date: january }, { date: march }, { date: december }] };
  return orders.list(db, filters).map(function (order) { return order.date; });
}

test('Orders sort newest first', function () {
  assert.deepEqual(history(), [march, january, december]);
});

test('Picker bounds are inclusive', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
  assert.deepEqual(history({ to: '2022-01-30' }), [january, december]);
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
});

test('Stored and picker dates share ISO keys', function () {
  assert.equal(dates.normalizeDateKey(march), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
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
  var result = ledger.recordSettlement(account(), 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('String 500 adds numerically', function () {
  var result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

function assertRejected(amount) {
  var db = account();
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: zero and negative rejected', function () {
  assertRejected(0);
  assertRejected(-500);
});

test('Reject non-numeric and sub-paise amounts', function () {
  assertRejected('abc');
  assertRejected('0.001');
});

test('Cross-year range includes both endpoints newest first', function () {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }), [march, january, december]);
  assert.equal(dates.getFiscalYear('31/03/2024'), 'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'), 'FY24-25');
});

test('Posting a text amount updates Meera and records a numeric payment', function () {
  var db = account();
  var result = ledger.recordSettlement(db, '1', '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.nextSettlementId, 506);
});

test('Reject invalid payments without consuming an ID or changing balances', function () {
  [true, [500], {}, null, ' ', '0', '-1', '500abc', 'Infinity', Infinity, NaN].forEach(assertRejected);
});
