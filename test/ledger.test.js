const test = require('node:test');
const assert = require('node:assert/strict');
const ledger = require('../lib/ledger');

function sampleLedger() {
  return {
    customers: [{
      id: 1, name: 'Meera Joshi', openingBalance: 0,
      totalBilled: 1232.01, totalSettled: 1200, balance: 32.01
    }],
    settlements: [{ id: 10, customerId: 1, amount: 1200 }],
    nextSettlementId: 11
  };
}

test('string settlement amounts add numerically and preserve earlier entries', function () {
  const db = sampleLedger();
  const previous = db.settlements[0];
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, -467.99);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements[1], previous);
  assert.equal(ledger.listCustomers(db)[0].balance, -467.99);
});

test('decimal settlements round ledger balances to paise', function () {
  const db = sampleLedger();
  db.customers[0].totalBilled = 1200.3;
  db.customers[0].totalSettled = '1200.10';
  const result = ledger.recordSettlement(db, 1, '0.20');
  assert.equal(result.customer.totalSettled, 1200.3);
  assert.equal(result.customer.balance, 0);
  assert.equal(result.settlement.amount, 0.2);
});

test('invalid settlement amounts leave the ledger unchanged', function () {
  for (const amount of [0, -1, '', 'abc', 'Infinity', Infinity, NaN, true, {}, null]) {
    const db = sampleLedger();
    const before = JSON.stringify(db);
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false, String(amount));
    assert.equal(JSON.stringify(db), before);
  }
});
