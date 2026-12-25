var test = require('node:test');
var assert = require('node:assert/strict');
var ledger = require('../lib/ledger');

function account() {
  return {
    nextSettlementId: 501,
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }],
    settlements: []
  };
}

test('a payment from the form increases settled by 500 and reduces the balance by 500', function () {
  var db = account();
  var result = ledger.recordSettlement(db, '1', '500', 'upi', 'Received');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
});

test('successive numeric and string payments preserve paise and numeric totals', function () {
  var db = account();
  db.customers[0].totalSettled = '1200';
  ledger.recordSettlement(db, 1, 0.10);
  ledger.recordSettlement(db, 1, '0.20');
  assert.equal(db.customers[0].totalSettled, 1200.30);
  assert.equal(db.customers[0].balance, 1231.71);
  assert.equal(db.settlements.length, 2);
});

test('invalid payments leave customer, settlement history and next ID unchanged', function () {
  var db = account();
  for (var value of [0, -1, '0.001', '', ' ', '500abc', 'Infinity', NaN, Infinity, true, [500], null, undefined]) {
    assert.equal(ledger.recordSettlement(db, 1, value).ok, false, String(value));
    assert.deepEqual(db, account());
  }
});
