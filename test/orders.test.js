const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');

function sampleOrders() {
  return {
    orders: [
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' },
      { id: 1008, date: '15/03/2022' },
      { id: 1002, date: '2022-02-01' },
      { id: 1003, date: '15/03/2022' },
      { id: 1009, date: '31/02/2022' }
    ]
  };
}

function ids(db, filters) {
  return orders.list(db, filters).map(function (order) { return order.id; });
}

test('orders sort by calendar date, with invalid dates last and ties stable', function () {
  const db = sampleOrders();
  assert.deepEqual(ids(db), [1008, 1003, 1002, 1004, 1001, 1009]);
  assert.equal(db.orders[0].id, 1004);
});

test('date ranges include both endpoints and exclude invalid stored dates', function () {
  const db = sampleOrders();
  assert.deepEqual(ids(db, { from: '2022-01-30', to: '2022-03-15' }), [1008, 1003, 1002, 1004]);
  assert.deepEqual(ids(db, { from: '15/03/2022', to: '2022-03-15' }), [1008, 1003]);
  assert.deepEqual(ids(db, { to: '2021-12-28' }), [1001]);
  assert.deepEqual(ids(db, { from: '2022-02-01' }), [1008, 1003, 1002]);
});

test('invalid and reversed date ranges return no orders', function () {
  const db = sampleOrders();
  for (const filters of [
    { from: '2022-02-29' },
    { to: '31/04/2022' },
    { from: 'not a date' },
    { from: '2022-03-16', to: '2022-03-15' }
  ]) {
    assert.deepEqual(ids(db, filters), []);
  }
});

test('leap days are valid only in leap years', function () {
  const db = { orders: [
    { id: 1, date: '29/02/2024' },
    { id: 2, date: '29/02/2023' },
    { id: 3, date: '2024-03-01' }
  ] };
  assert.deepEqual(ids(db, { from: '2024-02-29', to: '2024-03-01' }), [3, 1]);
});
