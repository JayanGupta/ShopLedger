const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isDeepStrictEqual } = require('node:util');
const { listCustomers, recordSettlement } = require('../lib/ledger');

function meeraLedger() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 1
  };
}

test('CURRENT BEHAVIOUR: numeric settlement updates Meera’s totals arithmetically', () => {
  const db = meeraLedger();
  const result = recordSettlement(db, 1, 500);

  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(listCustomers(db)[0].balance, 732.01);
});

test('CURRENT BEHAVIOUR: Meera’s browser settlement updates numeric totals', () => {
  const db = meeraLedger();
  const result = recordSettlement(db, '1', '500');

  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(listCustomers(db)[0].balance, 732.01);
});

test('CURRENT BEHAVIOUR: falsy and nonpositive settlement amounts are rejected without a write', () => {
  for (const amount of [undefined, '', 0, '0', -1, '-1', NaN, -Infinity]) {
    const db = meeraLedger();

    assert.equal(recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, meeraLedger());
  }
});

test('CURRENT BEHAVIOUR: invalid and unsupported settlement input leaves the ledger untouched', () => {
  for (const amount of ['abc', 'Infinity', Infinity, true, false, [500], { amount: 500 }]) {
    const db = meeraLedger();

    assert.equal(recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, meeraLedger());
  }
});

test('CURRENT BEHAVIOUR: a missing totalSettled starts at zero', () => {
  const db = meeraLedger();
  delete db.customers[0].totalSettled;
  const result = recordSettlement(db, 1, 500);

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 500);
  assert.equal(result.customer.balance, 1932.01);
  assert.equal(listCustomers(db)[0].totalSettled, 500);
  assert.equal(listCustomers(db)[0].balance, 1932.01);
});

test('EXPECTED BEHAVIOUR: numeric 500 and string "500" have identical ledger effects', () => {
  const numeric = meeraLedger();
  const browser = meeraLedger();

  assert.equal(recordSettlement(numeric, 1, 500).ok, true);
  assert.equal(recordSettlement(browser, 1, '500').ok, true);
  assert.deepEqual(browser.customers, numeric.customers);
  assert.deepEqual(browser.settlements.map(entry => entry.amount), [500]);
  assert.equal(browser.nextSettlementId, numeric.nextSettlementId);
});

test('EXPECTED BEHAVIOUR: Meera’s browser settlement leaves ₹732.01 due and ₹1,700 settled', () => {
  const db = meeraLedger();
  const result = recordSettlement(db, '1', '500');
  const [customer] = listCustomers(db);

  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(
    { totalSettled: customer.totalSettled, balance: customer.balance },
    { totalSettled: 1700, balance: 732.01 }
  );
});

test('EXPECTED BEHAVIOUR: invalid settlements leave all ledger data untouched', () => {
  const outcomes = ['', '  ', 0, -1, '-1', NaN, -Infinity, 'abc', 'Infinity', Infinity].map(amount => {
    const db = meeraLedger();
    const result = recordSettlement(db, 1, amount);
    return { amount, ok: result.ok, unchanged: isDeepStrictEqual(db, meeraLedger()) };
  });

  assert.deepEqual(outcomes.filter(({ ok, unchanged }) => ok || !unchanged), []);
});

test('EXPECTED BEHAVIOUR: missing totalSettled starts at zero', () => {
  const db = meeraLedger();
  delete db.customers[0].totalSettled;
  const result = recordSettlement(db, 1, 500);

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 500);
  assert.equal(result.customer.balance, 1932.01);
});

test('EXPECTED BEHAVIOUR: repeated decimal settlements preserve two-decimal totals', () => {
  const db = meeraLedger();
  db.customers[0].totalSettled = 0;

  for (const amount of [0.1, 0.2, 0.3]) {
    assert.equal(recordSettlement(db, 1, amount).ok, true);
  }

  assert.equal(db.customers[0].totalSettled, 0.6);
  assert.equal(db.customers[0].balance, 2431.41);
});

test('EXPECTED BEHAVIOUR: settlements reject sub-paisa and precision-losing payments without mutation', () => {
  for (const [priorSettled, amount] of [[1200, '0.004'], [1200, '1e15'], [1e15, 0.01]]) {
    const db = meeraLedger();
    db.customers[0].totalSettled = priorSettled;
    const before = structuredClone(db);

    assert.equal(recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});

test('EXPECTED BEHAVIOUR: the feed and balance use the same rounded payment', () => {
  const db = meeraLedger();
  const result = recordSettlement(db, 1, '0.005');

  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 0.01);
  assert.equal(result.customer.totalSettled, 1200.01);
  assert.equal(result.customer.balance, 1232);
});
