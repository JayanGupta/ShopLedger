// Ticket #3 — order history order/date filter, khata settlement arithmetic.
// Run: npm test  (node --test)

var test = require('node:test');
var assert = require('node:assert');

var dates = require('../lib/dates');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

var history = [
  { id: 1001, date: '28/12/2021', total: 676.9 },
  { id: 1004, date: '30/01/2022', total: 2194.5 },
  { id: 1008, date: '15/03/2022', total: 590 },
  { id: 1007, date: '04/03/2022', total: 1407 }
];

function ids(result) {
  return result.map(function (o) { return o.id; });
}

test('date keys are calendar-comparable from both input formats', function () {
  assert.strictEqual(dates.normalizeDateKey('05/01/2022'), '2022-01-05');
  assert.strictEqual(dates.normalizeDateKey('2022-01-05'), '2022-01-05');
  assert.strictEqual(dates.getFiscalYear('05/01/2022'), 'FY21-22');
  assert.strictEqual(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('order history is newest first', function () {
  var db = { orders: history.slice(), products: [], customers: [], settlements: [] };
  assert.deepStrictEqual(ids(orders.list(db, {})), [1008, 1007, 1004, 1001]);
});

test('date range filter follows the calendar', function () {
  var db = { orders: history.slice(), products: [], customers: [], settlements: [] };
  assert.deepStrictEqual(ids(orders.list(db, { from: '2022-01-01', to: '2022-01-31' })), [1004]);
  assert.deepStrictEqual(ids(orders.list(db, { from: '01/01/2022', to: '31/01/2022' })), [1004]);
  assert.deepStrictEqual(ids(orders.list(db, { from: '2022-03-01' })), [1008, 1007]);
});

function khataDb() {
  return {
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }],
    products: [],
    orders: [],
    settlements: [],
    nextSettlementId: 505
  };
}

test('khata settlement adds numerically when the UI posts a string', function () {
  var db = khataDb();
  var res = ledger.recordSettlement(db, 1, '500', 'upi', 'Part payment at counter');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.settlement.amount, 500);
  assert.strictEqual(db.customers[0].totalSettled, 1700);
  assert.strictEqual(db.customers[0].balance, 732.01);
});

test('invalid settlement amounts are rejected without touching the ledger', function () {
  var db = khataDb();
  assert.strictEqual(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.strictEqual(ledger.recordSettlement(db, 1, 0).ok, false);
  assert.strictEqual(ledger.recordSettlement(db, 1, -5).ok, false);
  assert.strictEqual(db.customers[0].totalSettled, 1200);
  assert.strictEqual(db.settlements.length, 0);
});