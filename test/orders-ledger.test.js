const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function customerDb() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [], nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: orders sort by chronological date', () => {
  assert.deepEqual(orders.list(orderDb()).map(o => o.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker bounds compare chronological dates', () => {
  assert.deepEqual(orders.list(orderDb(), {
    from: '2021-12-28', to: '2022-01-30'
  }).map(o => o.id), [2, 3]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first text', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(null), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement adds numerically', () => {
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
    const result = ledger.recordSettlement(db, 1, amount);
    assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = customerDb();
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, before);
});

test('Orders sort and filter by chronological date', () => {
  assert.deepEqual(orders.list(orderDb()).map(o => o.id), [1, 2, 3]);
  assert.deepEqual(orders.list(orderDb(), {
    from: '2022-02-01', to: '2022-03-31'
  }).map(o => o.id), [1]);
  assert.deepEqual(orders.list(orderDb(), {
    from: '2021-12-28', to: '2022-01-30'
  }).map(o => o.id), [2, 3]);
});

test('String settlement is added numerically', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
});

test('Invalid settlements leave the ledger unchanged', () => {
  for (const amount of [0, -1, 'abc', '', ' ', null, true, Infinity, NaN]) {
    const db = customerDb();
    const before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});
