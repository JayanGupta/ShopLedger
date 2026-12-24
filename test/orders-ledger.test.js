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
    nextSettlementId: 501,
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: orders sort newest by calendar date', () => {
  assert.deepEqual(orders.list(orderDb()).map(o => o.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker range includes only matching dates', () => {
  const result = orders.list(orderDb(), { from: '2022-02-01', to: '2022-03-31' });
  assert.deepEqual(result.map(o => o.id), [1]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first strings', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey(null), '');
  assert.equal(dates.normalizeDateKey('bad'), 'bad');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement is added numerically', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -5]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric string settlement is rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
test('Orders use chronological dates and settlements accept only valid amounts', () => {
  const db = orderDb();
  assert.deepEqual(orders.list(db).map(o => o.id), [1, 2, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-03-31' }).map(o => o.id), [1]);
  assert.deepEqual(orders.list(db, { from: '2021-12-28', to: '2022-01-30' }).map(o => o.id), [2, 3]);
  for (const amount of [500, '500']) {
    const customers = customerDb();
    assert.equal(ledger.recordSettlement(customers, 1, amount).ok, true);
    assert.equal(customers.customers[0].totalSettled, 1700);
    assert.equal(customers.customers[0].balance, 732.01);
  }
  for (const amount of [0, -5, 'abc', '', ' ', null, Infinity]) {
    const customers = customerDb();
    assert.equal(ledger.recordSettlement(customers, 1, amount).ok, false);
    assert.equal(customers.customers[0].balance, 1232.01);
    assert.equal(customers.settlements.length, 0);
  }
});
