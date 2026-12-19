const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function datedOrders() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function customerDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Test Customer',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('dates.normalizeDateKey returns sortable ISO keys for both supported date formats', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('15/04/2022'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement handles numeric 500 as expected', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 500, 'cash', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero amount without changing data', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 0, 'cash', 'payment');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects negative amount without changing data', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, -10, 'cash', 'payment');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('orders are sorted newest first by calendar date and date picker range is inclusive', function () {
  var db = datedOrders();

  assert.deepEqual(orders.list(db, {}).map(function (order) { return order.id; }), [1, 2, 3]);
  assert.deepEqual(
    orders.list(db, { from: '2022-01-30' }).map(function (order) { return order.id; }),
    [1, 2]
  );
  assert.deepEqual(
    orders.list(db, { to: '2022-01-30' }).map(function (order) { return order.id; }),
    [2, 3]
  );
  assert.deepEqual(
    orders.list(db, { from: '2022-01-30', to: '2022-03-15' }).map(function (order) { return order.id; }),
    [1, 2]
  );
});

test('string settlement amounts are converted to numbers and Meera balance is correct', function () {
  var db = customerDb();
  db.customers[0].name = 'Meera Joshi';
  var result = ledger.recordSettlement(db, 7, '500', 'cash', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('non-numeric settlement amounts are rejected without changing customer data', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 'abc', 'cash', 'payment');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
