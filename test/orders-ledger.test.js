var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [{ date: '15/03/2022' }, { date: '30/01/2022' }, { date: '28/12/2021' }] };
}
function customerDb() {
  return { nextSettlementId: 1, customers: [{ id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }] };
}
function values(list) { return list.map(function (o) { return o.date; }); }

test('orders sort chronologically', function () {
  assert.deepEqual(values(orders.list(orderDb())), ['15/03/2022', '30/01/2022', '28/12/2021']);
});
test('date picker filters compare chronologically', function () {
  assert.deepEqual(values(orders.list(orderDb(), { from: '2022-01-01', to: '2022-01-31' })), ['30/01/2022']);
});
test('CURRENT BEHAVIOUR: normalizeDateKey converts ISO to display format', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});
test('CURRENT BEHAVIOUR: numeric settlement reduces balance', function () {
  var result = ledger.recordSettlement(customerDb(), 1, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
test('string settlement adds numerically', function () {
  var result = ledger.recordSettlement(customerDb(), 1, '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
test('CURRENT BEHAVIOUR: zero and negative settlements rejected', function () {
  [0, -5].forEach(function (amount) { var db = customerDb(); assert.equal(ledger.recordSettlement(db, 1, amount).ok, false); assert.equal(db.customers[0].balance, 1232.01); });
});
test('nonnumeric settlement is rejected without mutation', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
});

test('correct behavior: chronological orders and numeric settlements', function () {
  assert.deepEqual(values(orders.list(orderDb())), ['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepEqual(values(orders.list(orderDb(), { from: '2022-01-01', to: '2022-01-31' })), ['30/01/2022']);
  assert.equal(ledger.recordSettlement(customerDb(), 1, '500').customer.balance, 732.01);
  assert.equal(ledger.recordSettlement(customerDb(), 1, 'abc').ok, false);
});
