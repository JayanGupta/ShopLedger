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
    nextSettlementId: 501,
    customers: [{
      id: 1, name: 'Meera', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
    }],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: orders sort by calendar date', () => {
  assert.deepEqual(orders.list(orderDb()).map(o => o.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker range compares calendar dates', () => {
  const result = orders.list(orderDb(), { from: '2022-02-01', to: '2022-03-31' });
  assert.deepEqual(result.map(o => o.id), [1]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey produces day-first strings', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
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

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -1]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = customerDb();
  const before = JSON.stringify(db);
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.equal(JSON.stringify(db), before);
});

test('CORRECT BEHAVIOUR: history sorts and filters by calendar date', () => {
  assert.deepEqual(orders.list(orderDb()).map(o => o.id), [1, 2, 3]);
  assert.deepEqual(orders.list(orderDb(), {
    from: '2022-02-01', to: '2022-03-31'
  }).map(o => o.id), [1]);
  assert.deepEqual(orders.list(orderDb(), {
    from: '2022-01-30', to: '2022-01-30'
  }).map(o => o.id), [2]);
});

test('CORRECT BEHAVIOUR: string settlement is numeric', () => {
  const db = customerDb();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CORRECT BEHAVIOUR: invalid settlement amounts leave the ledger unchanged', () => {
  for (const amount of [0, -1, 'abc', '', null, true, Infinity, NaN]) {
    const db = customerDb();
    const before = JSON.stringify(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(JSON.stringify(db), before);
  }
});

