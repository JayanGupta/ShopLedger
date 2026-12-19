var test = require('node:test');
var assert = require('node:assert').strict;
var dates = require('../lib/dates');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

function history(filters) {
  var db = { orders: ['15/03/2022', '30/01/2022', '28/12/2021'].map(date => ({ date })) };
  return orders.list(db, filters).map(o => o.date);
}

test('CURRENT BEHAVIOUR: default history', function () {
  assert.deepEqual(history(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: picker range', function () {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('CURRENT BEHAVIOUR: date keys', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

function settle(amount) {
  var customer = { id: 1, name: 'Meera', totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 };
  var db = { customers: [customer], settlements: [], nextSettlementId: 1 };
  var result = ledger.recordSettlement(db, 1, amount);
  return [result.ok, customer.totalSettled, customer.balance, db.settlements.length, db.nextSettlementId];
}

test('CURRENT BEHAVIOUR: numeric payment', function () {
  assert.deepEqual(settle(500), [true, 1700, 732.01, 1, 2]);
});

test('CURRENT BEHAVIOUR: string payment', function () {
  assert.deepEqual(settle('500'), [true, 1700, 732.01, 1, 2]);
});

test('CURRENT BEHAVIOUR: zero and negative', function () {
  [0, -500].forEach(amount => assert.deepEqual(settle(amount), [false, 1200, 1232.01, 0, 1]));
});

test('CURRENT BEHAVIOUR: nonnumeric payment', function () {
  assert.deepEqual(settle('abc'), [false, 1200, 1232.01, 0, 1]);
});

test('regression: inclusive lower and upper bounds', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(history({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
});

test('regression: numeric strings settle like numbers and invalid inputs leave no entry', function () {
  assert.deepEqual(settle('500'), settle(500));
  [true, [500], 'Infinity', '500abc', ' ', null, Infinity].forEach(amount => {
    assert.deepEqual(settle(amount), [false, 1200, 1232.01, 0, 1]);
  });
});
