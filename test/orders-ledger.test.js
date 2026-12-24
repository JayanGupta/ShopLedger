var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function history(filters) {
  var db = { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
  return orders.list(db, filters).map(function (order) { return order.id; });
}

test('newest first', function () {
  assert.deepEqual(history(), [1, 2, 3]);
});

test('inclusive from', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), [1, 2]);
});

test('inclusive to', function () {
  assert.deepEqual(history({ to: '2022-01-30' }), [2, 3]);
});

test('inclusive range', function () {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [1, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(null), '');
});

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 1
  };
}

test('same-day orders retain their input order', function () {
  var db = { orders: [{ id: 1, date: '01/01/2023' }, { id: 2, date: '01/01/2023' }] };
  assert.deepEqual(orders.list(db), db.orders);
});

test('picker range crosses New Year', function () {
  assert.deepEqual(history({ from: '2021-12-27', to: '2022-02-01' }), [2, 3]);
});

test('string payment leaves Meera owing 732.01', function () {
  var db = account();
  ledger.recordSettlement(db, 1, '500');
  assert.equal(db.customers[0].balance, 732.01);
});

test('reject invalid payment types and non-finite values without mutation', function () {
  [true, [500], {}, null, ' ', '500abc', 'Infinity', Infinity, NaN].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});

test('CURRENT BEHAVIOUR: numeric payment', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('string payment updates numeric totals', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

[0, -1].forEach(function (amount) {
  test('CURRENT BEHAVIOUR: reject ' + amount, function () {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});

test('reject non-numeric payment', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, account());
});
