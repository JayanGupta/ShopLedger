var test = require('node:test');
var assert = require('node:assert/strict');
var dates = require('../lib/dates');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

function orderIds(filters) {
  var db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022' },
    { id: 1003, date: '14/01/2022', status: 'pending' },
    { id: 1004, date: '30/01/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };
  var result = orders.list(db, filters);
  assert.equal(db.orders[0].date, '28/12/2021');
  return result.map(function (order) { return order.id; });
}

test('stored dates and picker dates have the same chronological key', function () {
  assert.equal(dates.normalizeDateKey('29/02/2024'), '2024-02-29');
  assert.equal(dates.normalizeDateKey('2024-02-29'), '2024-02-29');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('fiscal year still changes on April 1 for both date formats', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('order history is newest first across months and years', function () {
  assert.deepEqual(orderIds(), [1008, 1007, 1004, 1003, 1002, 1001]);
});

test('January picker range excludes other months and respects status', function () {
  var filters = { from: '2022-01-01', to: '2022-01-31' };
  assert.deepEqual(orderIds(filters), [1004, 1003, 1002]);
  filters.status = 'pending';
  assert.deepEqual(orderIds(filters), [1003]);
});

test('open-ended and cross-month ranges include their boundaries', function () {
  assert.deepEqual(orderIds({ from: '2022-01-30' }), [1008, 1007, 1004]);
  assert.deepEqual(orderIds({ to: '2022-01-05' }), [1002, 1001]);
  assert.deepEqual(orderIds({ from: '2022-01-30', to: '2022-03-04' }), [1007, 1004]);
  assert.deepEqual(orderIds({ from: '2022-03-04', to: '2022-01-30' }), []);
});

test('same-day range includes both orders in their original order', function () {
  var db = { orders: [{ id: 1, date: '01/04/2022' }, { id: 2, date: '01/04/2022' }] };
  var result = orders.list(db, { from: '2022-04-01', to: '2022-04-01' });
  assert.deepEqual(result.map(function (order) { return order.id; }), [1, 2]);
});

function account() {
  return {
    customers: [{
      id: 1, name: 'Test account', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

[500, '500'].forEach(function (amount) {
  test('settlement updates the customer and entry for a ' + typeof amount, function () {
    var db = account();
    var result = ledger.recordSettlement(db, '1', amount, 'cash', 'Payment');
    assert.equal(result.ok, true);
    assert.equal(db.customers[0].totalSettled, 1700);
    assert.equal(db.customers[0].balance, 732.01);
    assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
    assert.equal(db.settlements.length, 1);
    assert.equal(db.settlements[0].amount, 500);
    assert.equal(db.settlements[0].mode, 'cash');
    assert.equal(db.nextSettlementId, 502);
  });
});

test('decimal payments accumulate numerically even with a stored string total', function () {
  var db = account();
  db.customers[0].totalSettled = '1200';
  ledger.recordSettlement(db, 1, '0.10');
  ledger.recordSettlement(db, 1, 0.20);
  assert.equal(db.customers[0].totalSettled, 1200.30);
  assert.equal(db.customers[0].balance, 1231.71);
  assert.equal(db.settlements[0].id, 502);
});

test('invalid payments leave the account, history and next ID untouched', function () {
  [0, '0', -1, '-1', '', ' ', null, undefined, 'bad', '500abc', NaN,
    Infinity, 'Infinity', true, [500], {}, '1e308'].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, account());
  });
});

test('sub-paise amounts cannot create a payment that differs from the balance change', function () {
  ['0.001', 1.005].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});
