var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function history(filters) {
  var db = { orders: [
    { date: '15/03/2022' }, { date: '30/01/2022' }, { date: '28/12/2021' }
  ] };
  return orders.list(db, filters).map(function (order) { return order.date; });
}

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('Newest orders first across years', function () {
  assert.deepEqual(history(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('Picker filters include both date boundaries', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(history({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('Both date formats produce ISO keys', function () {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
});

test('CURRENT BEHAVIOUR: numeric 500', function () {
  var result = ledger.recordSettlement(account(), 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('String 500 adds numerically', function () {
  var result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative rejected', function () {
  [0, -500].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});

test('Text payment rejected without mutation', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, account());
});

test('January history excludes December and March', function () {
  assert.deepEqual(history({ from: '2022-01-01', to: '2022-01-31' }), ['30/01/2022']);
});

test('Numeric and string payments leave identical accounts', function () {
  var numeric = account();
  var string = account();
  ledger.recordSettlement(numeric, 1, 500);
  ledger.recordSettlement(string, 1, '500');
  assert.deepEqual(string.customers, numeric.customers);
});

test('Invalid settlement inputs leave the ledger unchanged', function () {
  ['500abc', 'Infinity', 1e20, true, [500], '0.001', '0x20', null, '  '].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});

test('Fiscal year changes in April for both date formats', function () {
  assert.equal(dates.getFiscalYear('31/03/2024'), 'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'), 'FY24-25');
});
