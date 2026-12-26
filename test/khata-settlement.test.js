var test = require('node:test');
var assert = require('node:assert/strict');
var ledger = require('../lib/ledger');

function customerDb() {
  return {
    customers: [{
      id: 1, name: 'Meera Joshi', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
    }],
    nextSettlementId: 1,
    settlements: []
  };
}

test('Meera’s ₹500 payment from the form reduces her balance to ₹732.01', function () {
  var db = customerDb();
  var result = ledger.recordSettlement(db, '1', '500', 'upi');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
  assert.equal(db.settlements.length, 1);
});

test('Numeric payments accumulate to two decimal places', function () {
  var db = customerDb();
  db.customers[0].totalSettled = 0;
  ledger.recordSettlement(db, 1, 0.1);
  var result = ledger.recordSettlement(db, 1, 0.2);
  assert.equal(result.customer.totalSettled, 0.30);
  assert.equal(result.customer.balance, 2431.71);
});

test('Invalid payments leave the customer, settlement history and next ID intact', function () {
  var db = customerDb();
  [0, -1, '', '   ', '500abc', 'Infinity', NaN, null].forEach(function (amount) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerDb());
  });
});
