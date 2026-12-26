var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function orderFixture() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function customerFixture() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [], nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: order dates sort chronologically', function () {
  assert.deepEqual(orders.list(orderFixture()).map(function (o) { return o.id; }), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: ISO filters compare calendar dates', function () {
  var result = orders.list(orderFixture(), { from: '2022-01-01', to: '2022-03-31' });
  assert.deepEqual(result.map(function (o) { return o.id; }), [1, 2]);
  assert.deepEqual(orders.list(orderFixture(), { from: '2022-03-01' }).map(function (o) { return o.id; }), [1]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first text', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('invalid'), 'invalid');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces balance', function () {
  var db = customerFixture();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement uses numeric totals', function () {
  var db = customerFixture();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', function () {
  [0, -5].forEach(function (amount) {
    var db = customerFixture();
    var before = customerFixture();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  });
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', function () {
  var db = customerFixture();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, customerFixture());
});

test('Orders sort and filter by calendar date', function () {
  var db = orderFixture();
  function ids(list) { return list.map(function (o) { return o.id; }); }
  assert.deepEqual(ids(orders.list(db)), [1, 2, 3]);
  assert.deepEqual(ids(orders.list(db, { from: '2022-01-01', to: '2022-03-31' })), [1, 2]);
  assert.deepEqual(ids(orders.list(db, { from: '2022-03-15', to: '2022-03-15' })), [1]);
});

test('String settlements use numeric balances', function () {
  var db = customerFixture();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('Invalid settlement amounts are rejected without mutation', function () {
  [0, -5, 'abc', '', null, Infinity, NaN].forEach(function (amount) {
    var db = customerFixture();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerFixture());
  });
});
