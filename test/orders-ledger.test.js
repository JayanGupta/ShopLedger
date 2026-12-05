var test = require('node:test');
var assert = require('node:assert/strict');
var dates = require('../lib/dates');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

function sampleOrderDb() {
  return {
    orders: [
      { id: 1001, date: '28/12/2021' },
      { id: 1004, date: '30/01/2022' },
      { id: 1008, date: '15/03/2022' },
      { id: 1010, date: '31/03/2022' },
      { id: 1011, date: '01/04/2022' }
    ]
  };
}

function customerDb() {
  return {
    customers: [{
      id: 7,
      name: 'Meera Joshi',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }],
    settlements: [],
    nextSettlementId: 1
  };
}

test('Ticket 2: orders sort newest first by calendar date', function () {
  var ids = orders.list(sampleOrderDb()).map(function (order) { return order.id; });
  assert.deepEqual(ids, [1011, 1010, 1008, 1004, 1001]);
});

test('Ticket 2: ISO date-picker range filters DD/MM/YYYY orders inclusively', function () {
  var ids = orders.list(sampleOrderDb(), {
    from: '2022-03-01',
    to: '2022-03-31'
  }).map(function (order) { return order.id; });
  assert.deepEqual(ids, [1010, 1008]);
});

test('Ticket 2: normalizeDateKey keeps the existing ISO-to-Indian display conversion', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('Ticket 2: numeric settlement updates Meera’s total and balance', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, 500, 'upi', 'cash received');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('Ticket 2: JSON string settlement is converted to a number', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, 7, '500', 'upi', 'cash received');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('Ticket 2: zero, negative, and nonnumeric settlements are rejected without mutation', function () {
  [0, -500, 'not-a-number'].forEach(function (amount) {
    var db = customerDb();
    var result = ledger.recordSettlement(db, 7, amount, 'upi', 'invalid');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 1);
  });
});
