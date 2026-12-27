var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function customerDb() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 505
  };
}

test('CURRENT BEHAVIOUR: normalizes ISO dates without validating them', function () {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey('2022-99-40'), '40/99/2022');
  assert.equal(dates.normalizeDateKey(null), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.nextSettlementId, 506);
});

test('CURRENT BEHAVIOUR: rejects zero and negative settlements without mutation', function () {
  [0, -500].forEach(function (amount) {
    var db = customerDb();
    var before = JSON.stringify(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(JSON.stringify(db), before);
  });
});


test('Orders sort and filter chronologically across months and years', function () {
  assert.deepEqual(orders.list(orderDb()).map(function (o) { return o.id; }), [1, 2, 3]);
  assert.deepEqual(orders.list(orderDb(), {
    from: '2022-01-30', to: '2022-03-15'
  }).map(function (o) { return o.id; }), [1, 2]);
  assert.deepEqual(orders.list(orderDb(), { to: '2021-12-28' }).map(function (o) {
    return o.id;
  }), [3]);
});

test('Settlement accepts numeric strings as numbers and rejects invalid amounts', function () {
  var db = customerDb();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  [0, -500, 'abc', '', null].forEach(function (amount) {
    var before = JSON.stringify(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(JSON.stringify(db), before);
  });
});

test('CURRENT BEHAVIOUR: sorts stored dates chronologically and includes ISO boundaries', function () {
  var db = orderDb();
  assert.deepEqual(orders.list(db).map(function (o) { return o.id; }), [1, 2, 3]);
  assert.deepEqual(orders.list(db, {
    from: '2022-01-30', to: '2022-03-15'
  }).map(function (o) { return o.id; }), [1, 2]);
  assert.deepEqual(orders.list(db, { to: '2021-12-28' }).map(function (o) {
    return o.id;
  }), [3]);
  assert.deepEqual(db.orders.map(function (o) { return o.id; }), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: converts string settlement to a numeric total', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, '1', '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: rejects invalid settlements without changing the ledger', function () {
  [0, -500, 'abc', '', null].forEach(function (amount) {
    var db = customerDb();
    var before = JSON.stringify(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(JSON.stringify(db), before);
  });
});
