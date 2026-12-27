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
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: default order list sorts chronologically', () => {
  assert.deepEqual(orders.list(orderDb()).map(o => o.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker range compares chronologically', () => {
  const result = orders.list(orderDb(), { from: '2022-02-01', to: '2022-03-31' });
  assert.deepEqual(result.map(o => o.id), [1]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first dates', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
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

test('CURRENT BEHAVIOUR: string settlement updates the numeric total', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

for (const amount of [0, -10]) {
  test('CURRENT BEHAVIOUR: settlement rejects ' + amount, () => {
    const db = customerDb();
    const before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  });
}

test('CURRENT BEHAVIOUR: nonnumeric settlement is rejected', () => {
  const db = customerDb();
  const before = structuredClone(db);
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, before);
});

test('Orders sort chronologically and respect date picker bounds', () => {
  assert.deepEqual(orders.list(orderDb()).map(o => o.id), [1, 2, 3]);
  assert.deepEqual(
    orders.list(orderDb(), { from: '2022-02-01', to: '2022-03-31' }).map(o => o.id),
    [1]
  );
});

test('String settlements produce the same balance as numeric settlements', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('Invalid settlement amounts leave the ledger unchanged', () => {
  for (const amount of [0, -10, 'abc', '', ' ', null, true, Infinity, NaN]) {
    const db = customerDb();
    const before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});
