var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function orderHistory() {
  return {
    orders: [
      { id: 3, date: '28/12/2021' },
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' }
    ]
  };
}

function orderIds(list) {
  return list.map(function (order) { return order.id; });
}

function meeraLedger() {
  return {
    customers: [
      { id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }
    ],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: order history sorts newest date first', function () {
  var db = orderHistory();
  assert.deepEqual(orderIds(orders.list(db)), [1, 2, 3]);
  assert.deepEqual(orderIds(db.orders), [3, 1, 2]);
});

test('CURRENT BEHAVIOUR: date-picker bounds filter by calendar date', function () {
  var db = orderHistory();
  assert.deepEqual(orderIds(orders.list(db, { from: '2022-01-30' })), [1, 2]);
  assert.deepEqual(orderIds(orders.list(db, { to: '2022-01-30' })), [2, 3]);
  assert.deepEqual(orderIds(orders.list(db, { from: '2021-12-28', to: '2022-03-15' })), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns YYYY-MM-DD for both date formats', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '2022-01-30');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: a numeric settlement reduces the balance to 732.01', function () {
  var db = meeraLedger();
  var result = ledger.recordSettlement(db, 1, 500, 'upi', 'Part payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.id, 501);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.settlement.mode, 'upi');
  assert.equal(result.settlement.note, 'Part payment');
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
});

test('CURRENT BEHAVIOUR: a string settlement adds to the ledger total as a number', function () {
  var db = meeraLedger();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without changes', function () {
  [0, -500].forEach(function (amount) {
    var db = meeraLedger();
    var result = ledger.recordSettlement(db, 1, amount);
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.deepEqual(db, meeraLedger());
  });
});

test('CURRENT BEHAVIOUR: a non-numeric settlement is rejected without changes', function () {
  var db = meeraLedger();
  var result = ledger.recordSettlement(db, 1, 'nonsense');
  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual(db, meeraLedger());
});

test('order history compares real dates and includes both bounds', function () {
  var db = orderHistory();
  assert.deepEqual(orderIds(orders.list(db)), [1, 2, 3]);
  assert.deepEqual(orderIds(orders.list(db, { from: '2021-12-28', to: '2022-03-15' })), [1, 2, 3]);
  assert.deepEqual(orderIds(orders.list(db, { from: '2022-01-30', to: '2022-01-30' })), [2]);
  assert.deepEqual(orderIds(orders.list(db, { from: '30/01/2022', to: '15/03/2022' })), [1, 2]);
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('a string payment updates Meera\'s balance and invalid amounts leave the ledger intact', function () {
  var db = meeraLedger();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.settlement.amount, 500);

  var expectedLedger = structuredClone(db);
  ['nonsense', '', ' ', 'NaN', 'Infinity', Infinity, NaN, true, [500], {}, null, undefined].forEach(function (amount) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, expectedLedger);
  });
});
