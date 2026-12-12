// Changes made by RCninjax: Characterize existing order, date, and Khata behavior for ticket 2.
var test = require('node:test');
var assert = require('node:assert/strict');
var dates = require('../lib/dates');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

function makeDb() {
  return {
    orders: [
      { id: 1, date: '01/01/2022', customer: 'Alpha', status: 'completed' },
      { id: 2, date: '02/01/2022', customer: 'Beta', status: 'pending' }
    ],
    customers: [{
      id: 1,
      name: 'Test customer',
      openingBalance: 100,
      totalBilled: 900,
      totalSettled: 200,
      creditLimit: 5000
    }],
    settlements: [],
    nextSettlementId: 1
  };
}

test('characterization: date picker values normalize to stored date format', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
});

test('characterization: fiscal year boundaries use April as the start month', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
});

test('characterization: status and text filters select matching orders', function () {
  var db = makeDb();
  assert.deepEqual(orders.list(db, { status: 'pending', search: 'beta' }).map(function (o) { return o.id; }), [2]);
});

test('characterization: numeric settlements update totals and balance', function () {
  var db = makeDb();
  var result = ledger.recordSettlement(db, 1, 500, 'cash', 'counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 700);
  assert.equal(result.customer.balance, 300);
  assert.equal(result.settlement.amount, 500);
});

// Changes made by RCninjax: Regress chronological order sorting and inclusive date ranges.
test('regression: history sorts DD/MM/YYYY dates chronologically, newest first', function () {
  var db = makeDb();
  db.orders = [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1005, date: '02/02/2022' },
    { id: 1006, date: '18/02/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ];

  assert.deepEqual(orders.list(db, {}).map(function (o) { return o.id; }), [1008, 1007, 1006, 1005, 1004, 1001]);
});

test('regression: date picker range includes only orders in the inclusive calendar range', function () {
  var db = makeDb();
  db.orders = [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1005, date: '02/02/2022' },
    { id: 1006, date: '18/02/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ];

  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-03-31' }).map(function (o) { return o.id; }), [1008, 1007, 1006, 1005]);
});

test('regression: string settlement amounts are added as numbers', function () {
  var db = makeDb();
  var customer = db.customers[0];
  customer.name = 'Meera Joshi';
  customer.openingBalance = 450;
  customer.totalBilled = 1982.01;
  customer.totalSettled = 1200;

  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'test settlement');

  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
