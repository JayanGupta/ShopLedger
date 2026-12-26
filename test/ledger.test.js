var test = require('node:test');
var assert = require('node:assert/strict');
var ledger = require('../lib/ledger');

function fixture() {
  return {
    customers: [{
      id: 1, name: 'Test', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 505
  };
}

test('CURRENT BEHAVIOUR numeric payment updates balance and receipt', function () {
  var db = fixture();
  var result = ledger.recordSettlement(db, '1', 500, 'cash', 'paid');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].mode, 'cash');
  assert.equal(db.settlements[0].note, 'paid');
  assert.equal(db.nextSettlementId, 506);
});

test('CURRENT BEHAVIOUR string payment produces numeric total and receipt', function () {
  var result = ledger.recordSettlement(fixture(), 1, '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR unknown customer is rejected without mutation', function () {
  var db = fixture();
  assert.equal(ledger.recordSettlement(db, 99, 500).ok, false);
  assert.deepEqual(db, fixture());
});

test('string payment reduces due by 500 and supports repeated payments', function () {
  var db = fixture();
  var result = ledger.recordSettlement(db, '1', '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  ledger.recordSettlement(db, 1, ' 0.50 ');
  assert.equal(ledger.listCustomers(db)[0].balance, 731.51);
  assert.equal(db.customers[0].totalSettled, 1700.5);
});

test('invalid amounts leave the entire ledger unchanged', function () {
  [0, '0', -1, '-1', null, undefined, '', ' ', 'abc', '500x', false, true,
    {}, [500], NaN, Infinity, -Infinity, 'Infinity', '1e999', '0x10'].forEach(function (amount) {
    var db = fixture();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, fixture());
  });
});
