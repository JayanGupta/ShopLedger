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
function ids(filters) {
  return orders.list(orderDb(), filters).map(function (order) { return order.id; });
}
function customerDb() {
  return { customers: [{ id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }], settlements: [], nextSettlementId: 501 };
}

test('CURRENT BEHAVIOUR: order history default sorting', function () {
  assert.deepEqual(ids(), [1, 2, 3]);
});
test('CURRENT BEHAVIOUR: date picker from and to filters', function () {
  assert.deepEqual(ids({ from: '2022-02-01' }), [1]);
  assert.deepEqual(ids({ to: '2022-02-28' }), [2, 3]);
  assert.deepEqual(ids({ from: '2022-02-01', to: '2022-02-28' }), []);
});
test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first strings', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});
test('CURRENT BEHAVIOUR: numeric settlement', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 500, 'cash', '');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
test('CURRENT BEHAVIOUR: string settlement', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, '500', 'cash', '');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', function () {
  [0, -1].forEach(function (amount) {
    var db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  });
});
test('CURRENT BEHAVIOUR: non-numeric settlement', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('order history sorts and filters by calendar date', function () {
  assert.deepEqual(ids(), [1, 2, 3]);
  assert.deepEqual(ids({ from: '2022-01-30' }), [1, 2]);
  assert.deepEqual(ids({ to: '2022-01-30' }), [2, 3]);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-03-15' }), [1, 2]);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-01-30' }), [2]);
});
test('settlements accept numeric strings and reject non-numeric values', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  var invalidDb = customerDb();
  assert.equal(ledger.recordSettlement(invalidDb, 1, 'abc').ok, false);
  assert.equal(invalidDb.customers[0].balance, 1232.01);
  assert.equal(invalidDb.settlements.length, 0);
  ['', '  ', 'Infinity', Infinity, true, null].forEach(function (amount) {
    var invalid = customerDb();
    assert.equal(ledger.recordSettlement(invalid, 1, amount).ok, false);
    assert.equal(invalid.customers[0].balance, 1232.01);
    assert.equal(invalid.settlements.length, 0);
  });
});
