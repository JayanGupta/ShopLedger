var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

var march = '15/03/2022';
var january = '30/01/2022';
var december = '28/12/2021';

function history(filters) {
  var db = { orders: [{ date: december }, { date: march }, { date: january }] };
  return orders.list(db, filters).map(function (order) { return order.date; });
}

test('Default sort is newest first', function () {
  assert.deepEqual(history(), [march, january, december]);
});

test('From January includes March', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
});

test('To December excludes later months', function () {
  assert.deepEqual(history({ to: '2021-12-28' }), [december]);
});

test('January through March includes both bounds', function () {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
});

test('normalizeDateKey returns year-first keys', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

function checkPayment(amount, settled, balance, entryAmount) {
  var db = account();
  var result = ledger.recordSettlement(db, '1', amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, settled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements.length, 1);
  assert.equal(db.settlements[0].amount, entryAmount);
  assert.equal(db.nextSettlementId, 502);
}

test('CURRENT BEHAVIOUR: numeric 500 leaves 732.01', function () {
  checkPayment(500, 1700, 732.01, 500);
});

test('String 500 leaves 732.01', function () {
  checkPayment('500', 1700, 732.01, 500);
});

function checkRejected(amount) {
  var db = account();
  var result = ledger.recordSettlement(db, '1', amount);
  assert.equal(result.ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: zero is rejected', function () {
  checkRejected(0);
});

test('CURRENT BEHAVIOUR: negative is rejected', function () {
  checkRejected(-1);
});

test('Non-numeric text is rejected', function () {
  checkRejected('abc');
});

test('Year boundary includes both endpoints and preserves equal-date order', function () {
  var db = { orders: [
    { id: 1, date: '31/12/2021' },
    { id: 2, date: '01/01/2022' },
    { id: 3, date: '01/01/2022' },
    { id: 4, date: '02/01/2022' }
  ] };
  var result = orders.list(db, { from: '2021-12-31', to: '2022-01-01' });
  assert.deepEqual(result.map(function (order) { return order.id; }), [2, 3, 1]);
});

test('Fiscal year still changes in April for both date formats', function () {
  assert.equal(dates.getFiscalYear('31/03/2024'), 'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'), 'FY24-25');
});

test('Numeric and string payments have identical effects', function () {
  [500, '500'].forEach(function (amount) {
    checkPayment(amount, 1700, 732.01, 500);
  });
});

test('Invalid amounts leave the account, entries and counter untouched', function () {
  ['500abc', '0', '-2', ' ', 'Infinity', Infinity, NaN, null, true, [500], {}].forEach(checkRejected);
});

test('Settlement rounding cannot persist an infinite total', function () {
  checkRejected(Number.MAX_VALUE);
});
