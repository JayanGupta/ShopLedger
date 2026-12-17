var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function history(filters) {
  var db = { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
  return orders.list(db, filters).map(order => order.id);
}

test('newest date first', function () {
  assert.deepEqual(history(), [1, 2, 3]);
});

test('picker bounds include matching dates', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), [1, 2]);
  assert.deepEqual(history({ to: '2022-03-15' }), [1, 2, 3]);
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [1, 2]);
});

test('normalizeDateKey returns DD/MM/YYYY', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    nextSettlementId: 1,
    settlements: []
  };
}

function settle(amount, settled, balance) {
  var db = account();
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, settled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements[0].amount, 500);
}

test('numeric 500 reduces balance', function () {
  settle(500, 1700, 732.01);
});

test('string 500 reduces balance', function () {
  settle('500', 1700, 732.01);
});

function reject(amount) {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('zero and negative amounts rejected', function () {
  [0, -1, '0', '-1'].forEach(reject);
});

test('non-numeric text rejected', function () {
  reject('abc');
});

test('cross-year picker range includes both endpoints newest first', function () {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }), [1, 2, 3]);
});

test('decimal string payments add numerically', function () {
  var db = account();
  ledger.recordSettlement(db, 1, '499.99');
  ledger.recordSettlement(db, 1, '0.01');
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.customers[0].totalSettled, 1700);
});

test('invalid types and nonfinite payments leave account untouched', function () {
  [true, [500], {}, null, '', ' ', Infinity, 'Infinity', NaN].forEach(reject);
});
