const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const orderDb = {
  orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ]
};

function meeraDb() {
  return {
    customers: [
      { id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }
    ],
    settlements: [],
    nextSettlementId: 1
  };
}

test('CURRENT BEHAVIOUR: order history lists March, January, then December', () => {
  assert.deepEqual(orders.list(orderDb).map(o => o.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: ISO picker bounds include January and March and exclude December', () => {
  assert.deepEqual(orders.list(orderDb, { from: '2022-01-30', to: '2022-03-15' }).map(o => o.id), [1, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns trimmed day-first dates', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera’s balance to ₹732.01', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement adds to the numeric settled total', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without state changes', () => {
  for (const amount of [0, -500]) {
    const db = meeraDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, meeraDb());
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without state changes', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, 'invalid');
  assert.equal(result.ok, false);
  assert.deepEqual(db, meeraDb());
});

test('order history sorts by real date and includes both ISO filter boundaries', () => {
  const ids = filters => orders.list(orderDb, filters).map(o => o.id);
  assert.deepEqual(ids(), [1, 2, 3]);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-03-15' }), [1, 2]);
  assert.deepEqual(ids({ from: '2022-01-30' }), [1, 2]);
  assert.deepEqual(ids({ to: '2022-01-30' }), [2, 3]);
  assert.deepEqual(ids({ from: '2021-12-28', to: '2022-01-30' }), [2, 3]);
});

test('numeric-string settlement records ₹500 and leaves Meera owing ₹732.01', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('invalid settlement amounts leave the ledger and settlement counter unchanged', () => {
  for (const amount of [0, -500, 'invalid', '', ' ', Infinity, 'Infinity', true, [500], null]) {
    const db = meeraDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, meeraDb());
  }
});
