const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function customerDb() {
  return {
    nextSettlementId: 1,
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01
    }],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: orders sort by real date', () => {
  assert.deepEqual(orders.list(orderDb()).map(order => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: ISO date picker filters use chronological bounds', () => {
  const ids = filters => orders.list(orderDb(), filters).map(order => order.id);
  assert.deepEqual(ids({ from: '2022-01-01' }), [1, 2]);
  assert.deepEqual(ids({ to: '2022-02-28' }), [2, 3]);
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-02-28' }), [2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first text', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement updates balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: numeric string settlement adds numerically', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -1]) {
    const db = customerDb();
    const before = customerDb();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.deepEqual(db, before);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, customerDb());
});

test('Order history sorts and filters by actual dates', () => {
  assert.deepEqual(orders.list(orderDb()).map(order => order.id), [1, 2, 3]);
  assert.deepEqual(
    orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-28' }).map(order => order.id),
    [2]
  );
  assert.deepEqual(
    orders.list(orderDb(), { from: '2022-01-30', to: '2022-01-30' }).map(order => order.id),
    [2]
  );
});

test('Settlements accept numeric strings and reject invalid amounts', () => {
  const db = customerDb();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  for (const amount of [0, -1, 'abc', '', null, Infinity]) {
    const invalidDb = customerDb();
    assert.equal(ledger.recordSettlement(invalidDb, 1, amount).ok, false);
    assert.deepEqual(invalidDb, customerDb());
  }
});
