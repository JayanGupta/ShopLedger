var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function history(filters) {
  var db = { orders: [
    { id: 1, date: '28/12/2021' },
    { id: 3, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' }
  ] };
  return orders.list(db, filters).map(function (order) { return order.id; });
}

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('History sorts newest first across months and years', function () {
  assert.deepEqual(history(), [3, 2, 1]);
});

test('Picker bounds are inclusive across months', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), [3, 2]);
  assert.deepEqual(history({ to: '2022-03-15' }), [3, 2, 1]);
  assert.deepEqual(history({ to: '2022-01-30' }), [2, 1]);
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [3, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns DD/MM/YYYY', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric 500 reduces balance', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('String 500 updates the stored customer and entry numerically', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negatives rejected', function () {
  [0, -1, '0', '-1'].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});

test('Text is rejected before changing the ledger', function () {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, account());
});

test('Decimal payments preserve paise and reject unrepresentable amounts', function () {
  var db = account();
  ['0.001', '0x10', 1e308].forEach(function (amount) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
  assert.equal(ledger.recordSettlement(db, 1, '500.01').customer.balance, 732);
  assert.equal(db.settlements[0].amount, 500.01);
});

test('History spans year boundaries and preserves same-day order', function () {
  var db = { orders: [
    { id: 1, date: '31/12/2021' },
    { id: 2, date: '01/01/2022' },
    { id: 3, date: '01/01/2022' }
  ] };
  var result = orders.list(db, { from: '2021-12-31', to: '2022-01-01' });
  assert.deepEqual(result.map(function (o) { return o.id; }), [2, 3, 1]);
  assert.equal(db.orders[0].id, 1);
});

test('String payment leaves Meera owing 732.01', function () {
  var db = account();
  var result = ledger.recordSettlement(db, '1', '500');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.settlement.amount, 500);
});

test('Invalid amounts leave the account and settlement counter intact', function () {
  ['abc', '500abc', '', ' ', null, true, [500], {}, NaN, Infinity, 'Infinity'].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});
