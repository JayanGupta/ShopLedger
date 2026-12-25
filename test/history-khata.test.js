var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

var db = { orders: [
  { id: 1001, date: '28/12/2021' },
  { id: 1004, date: '30/01/2022' },
  { id: 1008, date: '15/03/2022' }
] };

function ids(filters) {
  return orders.list(db, filters).map(function (order) { return order.id; });
}

test('history sorts by year, month and day without changing stored order', function () {
  assert.deepEqual(ids(), [1008, 1004, 1001]);
  assert.equal(db.orders[0].id, 1001);
});

test('inclusive date filters accept picker and stored formats across months', function () {
  assert.deepEqual(ids({ from: '2022-01-30', to: '15/03/2022' }), [1008, 1004]);
  assert.deepEqual(ids({ to: '2022-01-01' }), [1001]);
  assert.deepEqual(ids({ from: '2022-03-15' }), [1008]);
});

test('fiscal year changes on April 1', function () {
  assert.equal(dates.getFiscalYear('31/03/2024'), 'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'), 'FY24-25');
});

function account() {
  return { customers: [{ id: 1, openingBalance: 0, totalBilled: 2432.01,
    totalSettled: 1200, balance: 1232.01 }], nextSettlementId: 505, settlements: [] };
}

test('a form payment increases settled and reduces due, including paise', function () {
  var data = account();
  var result = ledger.recordSettlement(data, '1', '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(data.settlements[0].amount, 500);
  ledger.recordSettlement(data, 1, 732.01);
  assert.equal(data.customers[0].balance, 0);
});

test('invalid payments leave the account, history and counter untouched', function () {
  var data = account();
  [0, -1, '', 'abc', '500x', '0.001', Infinity, true, [5]].forEach(function (amount) {
    assert.equal(ledger.recordSettlement(data, 1, amount).ok, false);
    assert.deepEqual(data, account());
  });
});
