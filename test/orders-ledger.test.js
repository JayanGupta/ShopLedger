var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function order(id, date) { return { id: id, date: date, status: 'completed' }; }
function customerDb() {
  return { nextSettlementId: 1, settlements: [], customers: [{
    id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
    totalSettled: 1200, balance: 1232.01
  }] };
}

test('FIXED BEHAVIOUR: orders.list sorts DD/MM/YYYY dates chronologically', function () {
  var result = orders.list({ orders: [order(1, '15/03/2022'), order(2, '30/01/2022'), order(3, '28/12/2021')] }, {});
  assert.deepEqual(result.map(function (item) { return item.id; }), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD filters compare normalized date keys', function () {
  var db = { orders: [order(1, '15/03/2022'), order(2, '30/01/2022'), order(3, '28/12/2021')] };
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-28' }).map(function (item) { return item.id; }), [2]);
  assert.equal(dates.normalizeDateKey('2022-01-30'), '20220130');
  assert.equal(dates.normalizeDateKey('30/01/2022'), '20220130');
});

test('CURRENT BEHAVIOUR: numeric settlement subtracts from Meera balance', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 500, 'upi', 'numeric');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
});

test('FIXED BEHAVIOUR: string settlement is converted to a numeric amount', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'string');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
});

test('FIXED BEHAVIOUR: zero, negative, and non-numeric settlements fail', function () {
  assert.equal(ledger.recordSettlement(customerDb(), 1, 0).ok, false);
  assert.equal(ledger.recordSettlement(customerDb(), 1, -10).ok, false);
  assert.equal(ledger.recordSettlement(customerDb(), 1, 'not-a-number').ok, false);
});

test('orders sort and filter by real dates, and string settlement amounts are numeric', function () {
  var db = { orders: [order(1, '15/03/2022'), order(2, '30/01/2022'), order(3, '28/12/2021')] };
  assert.deepEqual(orders.list(db, {}).map(function (item) { return item.id; }), [1, 2, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-28' }).map(function (item) { return item.id; }), [2]);
  var customerData = customerDb();
  var result = ledger.recordSettlement(customerData, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(customerData.customers[0].totalSettled, 1700);
  assert.equal(customerData.customers[0].balance, 732.01);
});
