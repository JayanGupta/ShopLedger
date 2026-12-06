const assert = require('node:assert/strict');
const test = require('node:test');
const ledger = require('../lib/ledger');

function dbWithCustomer(totalSettled = 1200) {
  return {
    customers: [{
      id: 1,
      name: 'Workshop customer',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: a numeric settlement reduces the outstanding balance', () => {
  const db = dbWithCustomer();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'Counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: a numeric string is added to the settled total', () => {
  const db = dbWithCustomer();
  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('CURRENT BEHAVIOUR: nonnumeric strings are rejected before ledger updates', () => {
  const db = dbWithCustomer();
  const result = ledger.recordSettlement(db, 1, 'unpaid');

  assert.equal(result.ok, false);
  assert.deepEqual(db, dbWithCustomer());
});

test('CURRENT BEHAVIOUR: zero and negative payments leave the account unchanged', () => {
  for (const amount of [0, '0', -10, '-10']) {
    const db = dbWithCustomer();

    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, dbWithCustomer());
  }
});

test('REGRESSION: a string payment posts the same amount and balance as a number', () => {
  const db = dbWithCustomer();
  const result = ledger.recordSettlement(db, '1', '500', 'upi', 'Workshop payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.settlement.mode, 'upi');
  assert.equal(result.settlement.note, 'Workshop payment');
  assert.equal(result.settlement.id, 501);
  assert.equal(db.nextSettlementId, 502);
  assert.equal(db.settlements[0], result.settlement);
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
});

test('REGRESSION: invalid settlement values do not create entries or mutate the customer', () => {
  for (const amount of ['', ' ', 'unpaid', 0, -1, '0', '-1', 0.001, '0.004',
    NaN, Infinity, 'Infinity', '-Infinity', 1e308, false, true, [500], {}, null, undefined]) {
    const db = dbWithCustomer();
    const result = ledger.recordSettlement(db, 1, amount);

    assert.equal(result.ok, false, 'Invalid amount: ' + String(amount));
    assert.deepEqual(db, dbWithCustomer());
  }
});

test('REGRESSION: decimal amounts and stored numeric strings use consistent currency rounding', () => {
  const db = dbWithCustomer('1200.00');
  const result = ledger.recordSettlement(db, 1, '0.105');

  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 0.11);
  assert.equal(result.customer.totalSettled, 1200.11);
  assert.equal(result.customer.balance, 1231.90);
  assert.equal(ledger.listCustomers(db)[0].balance, 1231.90);
});

test('REGRESSION: an invalid recorded balance fails before changing the account', () => {
  const db = dbWithCustomer('unreadable');
  const result = ledger.recordSettlement(db, 1, 500);

  assert.equal(result.ok, false);
  assert.deepEqual(db, dbWithCustomer('unreadable'));
});

test('CURRENT BEHAVIOUR: settling for an unknown customer leaves the ledger unchanged', () => {
  const db = dbWithCustomer();

  assert.deepEqual(ledger.recordSettlement(db, 2, 500), { ok: false, error: 'Customer not found' });
  assert.deepEqual(db, dbWithCustomer());
});
