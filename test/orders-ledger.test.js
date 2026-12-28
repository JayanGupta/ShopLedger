const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function history(filters) {
  const db = { orders: [
    { id: 1008, date: '15/03/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1001, date: '28/12/2021' }
  ] };
  return orders.list(db, filters).map(order => order.id);
}

test('Newest first', () => {
  assert.deepEqual(history(), [1008, 1004, 1001]);
});

test('Inclusive lower bound', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [1008, 1004]);
});

test('Inclusive upper bound', () => {
  assert.deepEqual(history({ to: '2022-03-15' }), [1008, 1004, 1001]);
});

test('Inclusive cross-month range', () => {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [1008, 1004]);
});

test('CURRENT BEHAVIOUR: day-first date keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return {
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('Numeric repayment', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('Numeric text repayment', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

for (const amount of [0, -5]) {
  test('Reject ' + amount, () => {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
}

test('Reject invalid amounts without changing the account', () => {
  for (const amount of ['abc', '500abc', 'Infinity', Infinity, NaN, true, [500], {}, null, ' ', '-5', '0']) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('March sale first and Meera owes 732.01 after form payment', () => {
  const db = account();
  ledger.recordSettlement(db, 1, '500');
  assert.deepEqual({
    ids: history({ from: '2022-01-30', to: '2022-03-15' }),
    balance: db.customers[0].balance
  }, { ids: [1008, 1004], balance: 732.01 });
});
