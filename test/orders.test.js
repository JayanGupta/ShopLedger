var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');

function fixture() {
  var dates = [
    '28/12/2021', '05/01/2022', '14/01/2022', '30/01/2022',
    '02/02/2022', '18/02/2022', '04/03/2022', '15/03/2022'
  ];
  return { orders: dates.map(function (date, i) {
    return {
      id: 1001 + i,
      date: date,
      status: i === 6 ? 'pending' : 'completed',
      coupon: i === 1 || i === 3 ? 'SAVE10' : ''
    };
  }) };
}

function ids(filters) {
  return orders.list(fixture(), filters).map(function (o) { return o.id; });
}

test('CURRENT BEHAVIOUR status and trimmed coupon search combine', function () {
  assert.deepEqual(ids({ status: 'pending' }), [1007]);
  assert.deepEqual(ids({ status: 'completed', search: ' save10 ' }), [1004, 1002]);
});

test('CURRENT BEHAVIOUR listing preserves source order', function () {
  var db = fixture();
  var original = db.orders.slice();
  orders.list(db);
  assert.deepEqual(db.orders, original);
});

test('CURRENT BEHAVIOUR equal calendar dates preserve input order across formats', function () {
  var db = { orders: [{ id: 1, date: '15/03/2022' }, { id: 2, date: '2022-03-15' }] };
  assert.deepEqual(orders.list(db), db.orders);
});

test('CURRENT BEHAVIOUR January excludes other months with Indian bounds', function () {
  assert.deepEqual(ids({ from: '01/01/2022', to: '31/01/2022' }), [1004, 1003, 1002]);
});

test('newest orders first', function () {
  assert.deepEqual(ids(), [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]);
});

test('January only', function () {
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-01-31' }), [1004, 1003, 1002]);
});

test('inclusive cross-month range', function () {
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-02-02' }), [1005, 1004]);
});

test('inclusive cross-year range', function () {
  assert.deepEqual(ids({ from: '28/12/2021', to: '2022-01-05' }), [1002, 1001]);
});

test('one-sided bounds', function () {
  assert.deepEqual(ids({ from: '2022-03-01' }), [1008, 1007]);
  assert.deepEqual(ids({ to: '05/01/2022' }), [1002, 1001]);
});
