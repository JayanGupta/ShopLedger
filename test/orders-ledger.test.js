var assert = require('assert');
var fs = require('fs');
var path = require('path');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

var db = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));

var newest = orders.list(db).map(function (order) { return order.id; });
assert.deepStrictEqual(newest.slice(0, 3), [1008, 1007, 1006], 'orders sort newest first by parsed date');

function idsInRange(from, to) {
  return orders.list(db, { from: from, to: to }).map(function (order) { return order.id; });
}

assert.deepStrictEqual(idsInRange('2022-01-30', '2022-01-30'), [1004], 'date boundaries include the selected day');
assert.deepStrictEqual(idsInRange('2022-01-01', '2022-01-31'), [1004, 1003, 1002], 'date range covers January');
assert.deepStrictEqual(idsInRange('2021-12-28', '2022-01-05'), [1002, 1001], 'date range crosses year boundary inclusively');
assert.deepStrictEqual(idsInRange('2022-01-30', '2022-02-02'), [1005, 1004], 'date range crosses month boundary inclusively');

var settlementDb = JSON.parse(JSON.stringify(db));
var customer = ledger.findCustomer(settlementDb, 1);
var oldTotalSettled = customer.totalSettled;
assert.strictEqual(oldTotalSettled, 1200);
// Isolate the requested balance arithmetic while preserving the source database.
customer.openingBalance = 0;
customer.totalBilled = 1232.01;

var result = ledger.recordSettlement(settlementDb, 1, '500', 'upi', 'Regression test');
assert.strictEqual(result.ok, true);
assert.strictEqual(result.customer.totalSettled, 1700);
assert.strictEqual(result.customer.balance, -467.99);
assert.strictEqual(result.settlement.amount, 500);
assert.strictEqual(settlementDb.settlements.length, db.settlements.length + 1);

// Refreshing/re-reading the stored source leaves it untouched and cannot record another payment.
var refreshedDb = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));
assert.strictEqual(refreshedDb.customers.filter(function (c) { return c.id === 1; })[0].totalSettled, oldTotalSettled);
assert.strictEqual(refreshedDb.settlements.length, db.settlements.length);

['', 'abc', '0', '-1', '0.001'].forEach(function (invalidAmount) {
  var invalid = ledger.recordSettlement(JSON.parse(JSON.stringify(db)), 1, invalidAmount, 'upi', '');
  assert.strictEqual(invalid.ok, false, 'reject invalid amount ' + JSON.stringify(invalidAmount));
});

console.log('Order history and customer ledger tests passed.');
