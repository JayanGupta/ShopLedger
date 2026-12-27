var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function ordersDb() {
  return {
    orders: [
      { id: 1, customer: 'March', date: '15/03/2022' },
      { id: 2, customer: 'January', date: '30/01/2022' },
      { id: 3, customer: 'December', date: '28/12/2021' }
    ]
  };
}

function settlementDb() {
  return {
    nextSettlementId: 1,
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts DD/MM/YYYY dates newest first', function () {
  var listed = orders.list(ordersDb());

  assert.deepEqual(listed.map(function (order) { return order.id; }), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list applies date-picker YYYY-MM-DD filters chronologically', function () {
  var listed = orders.list(ordersDb(), { from: '2022-01-01', to: '2022-02-28' });

  assert.deepEqual(listed.map(function (order) { return order.id; }), [2]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey produces sortable ISO date keys', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('5/3/2022'), '2022-03-05');
  assert.equal(dates.normalizeDateKey('2022-3-5'), '2022-03-05');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement subtracts a numeric ₹500 settlement from Meera balance', function () {
  var db = settlementDb();
  var result = ledger.recordSettlement(db, 7, 500, 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.deepEqual(result.settlement, {
    id: 1,
    customerId: 7,
    customerName: 'Meera',
    date: dates.today(),
    amount: 500,
    mode: 'upi',
    note: 'Khata settlement'
  });
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement converts a string ₹500 settlement to a number', function () {
  var db = settlementDb();
  var result = ledger.recordSettlement(db, 7, '500', 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero and negative amounts', function () {
  var zeroDb = settlementDb();
  var negativeDb = settlementDb();

  assert.deepEqual(ledger.recordSettlement(zeroDb, 7, 0), {
    ok: false,
    error: 'Settlement amount must be greater than zero'
  });
  assert.deepEqual(ledger.recordSettlement(negativeDb, 7, -500), {
    ok: false,
    error: 'Settlement amount must be greater than zero'
  });
  assert.equal(zeroDb.customers[0].balance, 1232.01);
  assert.equal(negativeDb.customers[0].balance, 1232.01);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects non-numeric amounts', function () {
  var db = settlementDb();
  var result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash');

  assert.deepEqual(result, {
    ok: false,
    error: 'Settlement amount must be greater than zero'
  });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
});

test('orders.list uses chronological dates for newest-first sorting and ISO date-picker ranges', function () {
  assert.deepEqual(
    orders.list(ordersDb()).map(function (order) { return order.id; }),
    [1, 2, 3]
  );
  assert.deepEqual(
    orders.list(ordersDb(), { from: '2022-01-01', to: '2022-02-28' })
      .map(function (order) { return order.id; }),
    [2]
  );
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('ledger.recordSettlement treats JSON string amounts as numbers and rejects invalid amounts', function () {
  var db = settlementDb();
  var result = ledger.recordSettlement(db, 7, '500', 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.deepEqual(ledger.recordSettlement(db, 7, 'not-a-number'), {
    ok: false,
    error: 'Settlement amount must be greater than zero'
  });
});
