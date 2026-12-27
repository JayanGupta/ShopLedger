'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const orderDb = {
  orders: [
    { id: 1, date: '15/03/2022', status: 'completed' },
    { id: 2, date: '30/01/2022', status: 'completed' },
    { id: 3, date: '28/12/2021', status: 'completed' }
  ]
};

function settlementDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: normalizeDateKey converts date-picker YYYY-MM-DD input', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: normalizeDateKey leaves DD/MM/YYYY input unchanged', () => {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: orders.list sorts DD/MM/YYYY dates newest first', () => {
  assert.deepEqual(orders.list(orderDb).map((order) => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list from date-picker input uses calendar dates', () => {
  assert.deepEqual(
    orders.list(orderDb, { from: '2022-01-01' }).map((order) => order.id),
    [1, 2]
  );
});

test('CURRENT BEHAVIOUR: orders.list to date-picker input uses calendar dates', () => {
  assert.deepEqual(
    orders.list(orderDb, { to: '2022-02-01' }).map((order) => order.id),
    [2, 3]
  );
});

test('CURRENT BEHAVIOUR: numeric settlement updates Meera balance to 732.01', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement is coerced to a numeric amount', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected without mutation', () => {
  for (const amount of [0, -1]) {
    const db = settlementDb();
    const before = JSON.parse(JSON.stringify(db));
    const result = ledger.recordSettlement(db, 7, amount, 'upi', 'payment');

    assert.equal(result.ok, false);
    assert.match(result.error, /greater than zero/);
    assert.deepEqual(db, before);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without ledger mutation', () => {
  const db = settlementDb();
  const before = JSON.parse(JSON.stringify(db));
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', 'payment');

  assert.equal(result.ok, false);
  assert.match(result.error, /greater than zero/);
  assert.deepEqual(db, before);
});

test('orders.list returns mixed DD/MM/YYYY dates newest first by calendar date', () => {
  assert.deepEqual(orders.list(orderDb).map((order) => order.id), [1, 2, 3]);
});

test('orders.list applies date-picker from and to filters by calendar date', () => {
  assert.deepEqual(
    orders.list(orderDb, { from: '2022-01-01' }).map((order) => order.id),
    [1, 2]
  );
  assert.deepEqual(
    orders.list(orderDb, { to: '2022-02-01' }).map((order) => order.id),
    [2, 3]
  );
  assert.deepEqual(
    orders.list(orderDb, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id),
    [2]
  );
});

test('ledger.recordSettlement treats JSON string amounts numerically', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('ledger.recordSettlement rejects non-numeric amounts without mutating the ledger', () => {
  const db = settlementDb();
  const before = JSON.parse(JSON.stringify(db));
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', 'payment');

  assert.equal(result.ok, false);
  assert.match(result.error, /greater than zero/);
  assert.deepEqual(db, before);
});
