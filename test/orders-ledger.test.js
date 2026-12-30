'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function sampleOrders() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function sampleLedger() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: default order sorts by date newest first', function () {
  assert.deepEqual(orders.list(sampleOrders()).map(order => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker filters compare chronological dates', function () {
  assert.deepEqual(orders.list(sampleOrders(), {
    from: '2022-02-01', to: '2022-03-20'
  }).map(order => order.id), [1]);
  assert.deepEqual(orders.list(sampleOrders(), {
    from: '2022-02-01'
  }).map(order => order.id), [1]);
  assert.deepEqual(orders.list(sampleOrders(), {
    to: '2022-01-31'
  }).map(order => order.id), [2, 3]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns sortable ISO dates', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 28/12/2021 '), '2021-12-28');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement subtracts from Meera balance', function () {
  const db = sampleLedger();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement updates totalSettled numerically', function () {
  const db = sampleLedger();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', function () {
  for (const amount of [0, -1]) {
    const db = sampleLedger();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: nonnumeric settlement is rejected without changing the balance', function () {
  const db = sampleLedger();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CORRECT BEHAVIOUR: order dates sort and filter chronologically', function () {
  assert.deepEqual(orders.list(sampleOrders()).map(order => order.id), [1, 2, 3]);
  assert.deepEqual(orders.list(sampleOrders(), {
    from: '2022-02-01', to: '2022-03-20'
  }).map(order => order.id), [1]);
  assert.deepEqual(orders.list(sampleOrders(), {
    to: '2022-01-31'
  }).map(order => order.id), [2, 3]);
});

test('CORRECT BEHAVIOUR: settlement strings are numeric and invalid amounts fail', function () {
  const db = sampleLedger();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  for (const amount of [0, -1, 'abc']) {
    const invalid = sampleLedger();
    assert.equal(ledger.recordSettlement(invalid, 1, amount).ok, false);
    assert.equal(invalid.customers[0].balance, 1232.01);
    assert.equal(invalid.settlements.length, 0);
  }
});
