const test = require('node:test');
const assert = require('node:assert/strict');
const ledger = require('../lib/ledger');

function fixture() {
  return {
    customers: [{
      id: 1, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01, creditLimit: 2000
    }],
    settlements: [],
    nextSettlementId: 7
  };
}

for (const [name, amounts, total, balance] of [
  ['string', ['500'], 1700, 732.01],
  ['number', [500], 1700, 732.01],
  ['decimal', [0.25], 1200.25, 1231.76],
  ['consecutive', [10, '20'], 1230, 1202.01]
]) {
  test(name, () => {
    const db = fixture();
    for (const amount of amounts) {
      const result = ledger.recordSettlement(db, '1', amount);
      assert.equal(result.ok, true);
      assert.deepEqual(result.settlement, db.settlements[0]);
    }
    assert.deepEqual(db.settlements.map(s => [s.id, s.customerId, s.amount]),
      amounts.map((a, i) => [7 + i, 1, Number(a)]).reverse());
    assert.equal(db.customers[0].totalSettled, total);
    assert.equal(db.customers[0].balance, balance);
    assert.equal(ledger.listCustomers(db)[0].balance, balance);
  });
}

for (const [name, id, amount] of [
  ['zero', 1, 0], ['negative', 1, -1],
  ['nonnumeric', 1, 'abc'], ['infinite', 1, Infinity], ['NaN', 1, NaN],
  ['overflow', 1, '1e309'], ['boolean', 1, true], ['array', 1, [500]],
  ['sub-paisa', 1, '0.001'], ['blank', 1, '  '],
  ['missing customer', 2, 500]
]) {
  test(name, () => {
    const db = fixture();
    assert.equal(ledger.recordSettlement(db, id, amount).ok, false);
    assert.deepEqual(db, fixture());
  });
}

test('round payments before accumulating', () => {
  const db = fixture();
  for (const amount of ['1.005', 1.005]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).settlement.amount, 1.01);
  }
  assert.equal(db.customers[0].totalSettled, 1202.02);
  assert.equal(db.customers[0].balance, 1229.99);
});

test('credit limit, charge and reversal', () => {
  const db = fixture();
  assert.equal(ledger.chargeOrderToKhata(db, 1, 768).ok, false);
  assert.deepEqual(db, fixture());
  assert.equal(ledger.chargeOrderToKhata(db, 1, 767.99).ok, true);
  assert.equal(db.customers[0].balance, 2000);
  ledger.reverseOrderDebit(db, 1, 767.99);
  assert.deepEqual(db, fixture());
});
