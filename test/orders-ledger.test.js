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
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [], nextSettlementId: 501
  };
}

function ids(filters) {
  return orders.list(orderDb(), filters).map(order => order.id);
}

test('CURRENT BEHAVIOUR: order dates sort newest first', () => {
  assert.deepEqual(ids(), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker filters compare chronologically', () => {
  assert.deepEqual(ids({ from: '2022-02-01' }), [1]);
  assert.deepEqual(ids({ to: '2022-02-28' }), [2, 3]);
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-03-31' }), [1, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('invalid'), 'invalid');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.nextSettlementId, 502);
});

test('CURRENT BEHAVIOUR: string settlement is converted to a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -500]) {
    const db = customerDb();
    const before = customerDb();
    assert.deepEqual(ledger.recordSettlement(db, 1, amount), {
      ok: false, error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, before);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, customerDb());
});

test('orders use chronological order and inclusive date filters', () => {
  assert.deepEqual(ids(), [1, 2, 3]);
  assert.deepEqual(ids({ from: '2022-02-01' }), [1]);
  assert.deepEqual(ids({ to: '2022-02-28' }), [2, 3]);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-03-15' }), [1, 2]);
});

test('settlements use numeric amounts and reject invalid input', () => {
  for (const amount of [500, '500']) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, true);
    assert.equal(db.customers[0].totalSettled, 1700);
    assert.equal(db.customers[0].balance, 732.01);
    assert.equal(db.settlements[0].amount, 500);
  }
  for (const amount of [0, -500, 'abc', '', null, Infinity, true]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, customerDb());
  }
});
