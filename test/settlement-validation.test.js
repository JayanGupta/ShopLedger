const test = require('node:test');
const assert = require('node:assert/strict');
const ledger = require('../lib/ledger');

function fixture() {
  return {
    nextSettlementId: 1,
    customers: [{id: 1, name: 'Test', openingBalance: 100, totalBilled: 0, totalSettled: 20}]
  };
}

// The JSON API is expected to receive a finite, positive numeric amount.
for (const [name, amount] of [
  ['missing', undefined], ['null', null], ['zero', 0], ['negative', -1],
  ['NaN', NaN], ['infinity', Infinity], ['negative infinity', -Infinity],
  ['non-numeric string', 'abc'], ['numeric string', '10'],
  ['boolean', true], ['object', {}], ['sub-paise', 0.001],
  ['extra decimal places', 12.345], ['unsafe amount', 1e20]
]) {
  test('reject settlement amount: ' + name, () => {
    const db = fixture();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');
    assert.equal(result.ok, false);
    assert.deepEqual(db, before);
  });
}

test('valid decimal settlement updates balance and records payment', () => {
  const db = fixture();
  const result = ledger.recordSettlement(db, 1, 12.50, 'upi', '');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 32.50);
  assert.equal(db.customers[0].balance, 67.50);
  assert.equal(db.settlements[0].amount, 12.50);
});

test('unknown customer leaves ledger unchanged', () => {
  const db = fixture();
  const before = structuredClone(db);
  assert.equal(ledger.recordSettlement(db, 99, 10, 'upi', '').ok, false);
  assert.deepEqual(db, before);
});
