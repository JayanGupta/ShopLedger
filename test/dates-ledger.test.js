var test = require('node:test');
var assert = require('node:assert');

var dates = require('../lib/dates');
var ledger = require('../lib/ledger');
var orders = require('../lib/orders');

test('date keys sort DD/MM/YYYY and ISO dates chronologically', function () {
  assert.strictEqual(dates.normalizeDateKey('30/01/2022'), '2022-01-30');
  assert.strictEqual(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.strictEqual(dates.normalizeDateKey('04/03/2022'), '2022-03-04');
});

test('order history sorts newest first and filters inclusive date ranges', function () {
  var db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };
  assert.deepStrictEqual(orders.list(db, {}).map(function (value) { return value.id; }), [1008, 1007, 1004, 1001]);
  assert.deepStrictEqual(orders.list(db, { from: '2022-01-01', to: '2022-01-31' }).map(function (value) { return value.id; }), [1004]);
});

test('same-day orders sort by descending id', function () {
  var db = { orders: [
    { id: 1001, date: '05/01/2022' },
    { id: 1003, date: '05/01/2022' },
    { id: 1002, date: '05/01/2022' }
  ] };
  assert.deepStrictEqual(orders.list(db, {}).map(function (value) { return value.id; }), [1003, 1002, 1001]);
});

test('numeric string settlement reduces Khata balance numerically', function () {
  var db = {
    nextSettlementId: 1,
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }]
  };
  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'test');
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
});

test('non-positive and non-numeric settlements do not change Khata', function () {
  var db = {
    nextSettlementId: 1,
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }]
  };
  [0, -1, 'invalid'].forEach(function (amount) {
    var result = ledger.recordSettlement(db, 1, amount, 'upi', 'test');
    assert.strictEqual(result.ok, false);
  });
  assert.strictEqual(db.customers[0].totalSettled, 1200);
  assert.strictEqual(db.settlements, undefined);
});
