var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

var history = { orders: [
  { id: 1, date: '28/12/2021' },
  { id: 2, date: '01/01/2022' },
  { id: 3, date: '31/01/2022' },
  { id: 4, date: '15/03/2022' }
] };

function ids(filters) {
  return orders.list(history, filters).map(function (order) { return order.id; });
}

test('history sorts newest first across years', function () {
  assert.deepEqual(ids(), [4, 3, 2, 1]);
});

test('January range includes both boundaries and excludes other months', function () {
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-01-31' }), [3, 2]);
});

test('settlement from a form adds numerically and rounds the balance', function () {
  var customer = { id: 1, openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 };
  var db = { customers: [customer], nextSettlementId: 1 };
  var result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
});

test('invalid payments leave the account unchanged', function () {
  var db = { customers: [{ id: 1, totalSettled: 1200 }], nextSettlementId: 1 };
  ['abc', 'Infinity', true, 0, -1].forEach(function (amount) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.nextSettlementId, 1);
});
