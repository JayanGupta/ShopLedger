var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function makeCustomerDb(amountSettled) {
  return {
    nextSettlementId: 1,
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: amountSettled
    }],
    settlements: []
  };
}

var orderDb = {
  orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ]
};

test('orders.list returns mixed DD/MM/YYYY dates newest first', function () {
  assert.deepEqual(orders.list(orderDb).map(function (order) { return order.id; }), [1, 2, 3]);
});

test('orders.list applies inclusive YYYY-MM-DD date filters by calendar date', function () {
  assert.deepEqual(orders.list(orderDb, { from: '2022-01-01' }).map(function (order) { return order.id; }), [1, 2]);
  assert.deepEqual(orders.list(orderDb, { to: '2022-02-01' }).map(function (order) { return order.id; }), [2, 3]);
  assert.deepEqual(orders.list(orderDb, { from: '2022-01-01', to: '2022-02-01' }).map(function (order) { return order.id; }), [2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey converts picker dates and leaves other strings trimmed', function () {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-3-5'), '5/3/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey(null), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance by the amount', function () {
  var db = makeCustomerDb(1200);
  var result = ledger.recordSettlement(db, 7, 500, 'cash');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string settlement is added numerically to totalSettled', function () {
  var db = makeCustomerDb(1200);
  var result = ledger.recordSettlement(db, 7, '500', 'cash');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without changing customer', function () {
  var db = makeCustomerDb(1200);
  var result = ledger.recordSettlement(db, 7, 0, 'cash');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without changing customer', function () {
  var db = makeCustomerDb(1200);
  var result = ledger.recordSettlement(db, 7, -10, 'cash');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('non-numeric settlement string is rejected without changing totals', function () {
  var db = makeCustomerDb(1200);
  var result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, undefined);
  assert.equal(db.settlements.length, 0);
  assert.equal(db.nextSettlementId, 1);
});
