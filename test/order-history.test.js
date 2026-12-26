var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');

var db = {
  orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022' },
    { id: 1003, date: '14/01/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1005, date: '02/02/2022' },
    { id: 1006, date: '18/02/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ]
};

function orderIds(filters) {
  return orders.list(db, filters).map(function (order) { return order.id; });
}

test('Order history sorts newest first across months and years', function () {
  assert.deepEqual(orderIds(), [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
});

test('January date picker range excludes December, February and March', function () {
  assert.deepEqual(orderIds({ from: '2022-01-01', to: '2022-01-31' }), [1004, 1003, 1002]);
});

test('Both date formats include the start and end dates across New Year', function () {
  assert.deepEqual(orderIds({ from: '28/12/2021', to: '2022-01-05' }), [1002, 1001]);
});

test('One-sided filters include the boundary date', function () {
  assert.deepEqual(orderIds({ from: '2022-03-04' }), [1008, 1007]);
  assert.deepEqual(orderIds({ to: '05/01/2022' }), [1002, 1001]);
});

test('Same-day orders retain their input order and original date formats', function () {
  var sameDay = { orders: [
    { id: 1, date: '04/03/2022' },
    { id: 2, date: '2022-03-04' }
  ] };
  assert.deepEqual(orders.list(sameDay), [
    { id: 1, date: '04/03/2022' },
    { id: 2, date: '2022-03-04' }
  ]);
});

test('Fiscal year still changes on April 1 for both date formats', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});
