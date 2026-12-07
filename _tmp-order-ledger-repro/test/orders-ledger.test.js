var test = require('node:test');
var assert = require('node:assert/strict');

var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function makeOrderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function makeLedgerDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 1,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('FIXED BEHAVIOUR: orders.list sorts mixed dates newest first by calendar date', function () {
  var result = orders.list(makeOrderDb());
  assert.deepEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('FIXED BEHAVIOUR: date-picker from/to filters apply calendar boundaries to DD/MM/YYYY data', function () {
  var db = makeOrderDb();

  assert.deepEqual(
    orders.list(db, { from: '2022-01-01' }).map(function (order) { return order.date; }),
    ['15/03/2022', '30/01/2022']
  );
  assert.deepEqual(
    orders.list(db, { to: '2022-02-01' }).map(function (order) { return order.date; }),
    ['30/01/2022', '28/12/2021']
  );
  assert.deepEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map(function (order) { return order.date; }),
    ['30/01/2022']
  );
});

test('FIXED BEHAVIOUR: normalizeDateKey returns validated sortable date keys', function () {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-3-5'), '2022-03-05');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-02-30'), '');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('FIXED BEHAVIOUR: getFiscalYear still reads stored DD/MM/YYYY dates', function () {
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
});

test('FIXED BEHAVIOUR: numeric settlement reduces Meera balance to 732.01', function () {
  var db = makeLedgerDb();
  var result = ledger.recordSettlement(db, 1, 500, 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('FIXED BEHAVIOUR: string settlement is converted to a number before updating totals', function () {
  var db = makeLedgerDb();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('FIXED BEHAVIOUR: zero, negative, non-numeric, and non-finite settlements are rejected', function () {
  [0, -1, 'not-a-number', NaN, Infinity, '', null].forEach(function (amount) {
    var db = makeLedgerDb();
    var result = ledger.recordSettlement(db, 1, amount, 'cash', '');

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 501);
  });
});

