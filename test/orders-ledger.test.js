'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function ids(filters) {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022', coupon: 'SAVE10' },
    { id: 1004, date: '30/01/2022', coupon: 'SAVE10' },
    { id: 1008, date: '15/03/2022', status: 'pending' }
  ] };
  const before = structuredClone(db);
  const result = orders.list(db, filters).map(order => order.id);
  assert.deepEqual(db, before);
  return result;
}

function account() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{ id: 1, name: 'Sample', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }]
  };
}

test('CURRENT BEHAVIOUR: order history and inclusive picker bounds', () => {
  assert.deepEqual(ids(), [1004, 1001, 1008, 1002]);
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-01-31' }), [1004, 1001, 1008, 1002]);
  assert.deepEqual(ids({ to: '2022-01-10' }), [1002]);
  assert.deepEqual(ids({ from: '2022-02-01' }), [1004, 1001, 1008, 1002]);
});

test('CURRENT BEHAVIOUR: date keys for both input formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: fiscal year rolls over in April', () => {
  assert.equal(dates.getFiscalYear('31/03/2023'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2023-04-01'), 'FY23-24');
});

test('CURRENT BEHAVIOUR: numeric settlement', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.nextSettlementId, 502);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('CURRENT BEHAVIOUR: text settlement from the browser', () => {
  const result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, '1200500');
  assert.equal(result.customer.balance, -1198067.99);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative payments leave the account intact', () => {
  for (const amount of [0, '0', -1, '-1']) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('CURRENT BEHAVIOUR: non-numeric text produces NaN', () => {
  const result = ledger.recordSettlement(account(), 1, 'bad');
  assert.equal(result.ok, true);
  assert.equal(result.customer.balance, NaN);
  assert.equal(result.settlement.amount, NaN);
});

test('Regression: mixed dates and equal dates keep chronological and stable order', () => {
  const db = { orders: [
    { id: 1, date: '31/12/2022' }, { id: 2, date: '1/1/2023' }, { id: 3, date: '2023-01-01' }
  ] };
  assert.deepEqual(orders.list(db).map(o => o.id), [2, 3, 1]);
  assert.deepEqual(ids({ from: '2022-01-05', to: '2022-01-30', search: 'save10' }), [1004, 1002]);
});

test('Regression: numeric and text payments must leave identical ledgers', () => {
  const a = account();
  const b = account();
  ledger.recordSettlement(a, 1, 500);
  ledger.recordSettlement(b, 1, '500');
  assert.deepEqual(a, b);
});

test('Regression: reject malformed or unsafe amounts before any mutation', () => {
  for (const value of [null, undefined, '', ' ', true, [5], {}, 'bad', Infinity,
    NaN, '1e500', '0xff', 0.001, '1.234', Number.MAX_VALUE]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, value).ok, false, String(value));
    assert.deepEqual(db, account());
  }
});
