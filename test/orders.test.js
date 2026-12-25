var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');

function history() {
  return { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1005, date: '02/02/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };
}

function ids(list) {
  return list.map(function (order) { return order.id; });
}

test('history sorts newest first across years without reordering stored orders', function () {
  var db = history();
  assert.deepEqual(ids(orders.list(db)), [1008, 1007, 1005, 1004, 1001]);
  assert.deepEqual(ids(db.orders), [1001, 1004, 1005, 1007, 1008]);
});

test('date ranges include both endpoints across months and accept both formats', function () {
  var db = history();
  assert.deepEqual(ids(orders.list(db, { from: '2022-01-30', to: '2022-03-04' })), [1007, 1005, 1004]);
  assert.deepEqual(ids(orders.list(db, { from: '04/03/2022' })), [1008, 1007]);
  assert.deepEqual(ids(orders.list(db, { to: '2021-12-28' })), [1001]);
});

test('date keys preserve the April fiscal year boundary', function () {
  assert.equal(dates.getFiscalYear('31/03/2023'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2023-04-01'), 'FY23-24');
});
