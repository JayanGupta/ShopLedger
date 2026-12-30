var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function history(filters) {
  var rows = ['15/03/2022', '30/01/2022', '28/12/2021'].map(date => ({ date }));
  return orders.list({ orders: rows }, filters).map(row => row.date);
}

test('Newest first', function () {
  assert.deepEqual(history(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('Inclusive picker bounds', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(history({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), ['15/03/2022', '30/01/2022']);
});

test('ISO date keys', function () {
  for (var date of ['15/03/2022', '2022-03-15']) {
    assert.equal(dates.normalizeDateKey(date), '2022-03-15');
  }
});

function account() {
  return {
    customers: [{ id: 1, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 1
  };
}

function checkPayment(amount, settled, balance) {
  var db = account();
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, settled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements[0].amount, 500);
}

test('CURRENT BEHAVIOUR: numeric payment', function () {
  checkPayment(500, 1700, 732.01);
});

test('String payment', function () {
  checkPayment('500', 1700, 732.01);
});

function rejected(amount) {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: reject zero and negative', function () {
  rejected(0);
  rejected(-1);
});

test('Reject text', function () {
  rejected('abc');
});

test('Inclusive range across years', function () {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.equal(dates.getFiscalYear('01/04/2024'), 'FY24-25');
});

test('Numeric strings use arithmetic', function () {
  checkPayment('500.00', 1700, 732.01);
});

test('Reject invalid input without mutation', function () {
  for (var amount of ['abc', ' ', 'Infinity', Infinity, true, [500], '0', '-1']) {
    rejected(amount);
  }
});
