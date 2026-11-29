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
  const customer = {
    id: 1,
    name: 'Meera Joshi',
    openingBalance: 450,
    totalBilled: 1982.01,
    totalSettled: 1200,
    balance: 1232.01
  };
  return {
    db: { customers: [customer], settlements: [], nextSettlementId: 501 },
    customer
  };
}

test('orders.list sorts newest first by date', () => {
  const result = orders.list(sampleOrders());
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('orders.list from date picker filter includes dates on or after the date', () => {
  const result = orders.list(sampleOrders(), { from: '2022-01-01' });
  assert.deepEqual(result.map((order) => order.id), [1, 2]);
});

test('orders.list to date picker filter includes dates on or before the date', () => {
  const result = orders.list(sampleOrders(), { to: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.id), [2, 3]);
});

test('dates.normalizeDateKey returns sortable ISO keys for stored and picker dates', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 28/12/2021 '), '2021-12-28');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement of 500 preserves arithmetic and updates balance', () => {
  const { db, customer } = sampleLedger();
  const result = ledger.recordSettlement(db, 1, 500);

  assert.equal(result.ok, true);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('string settlement amount is converted to a number before updating the balance', () => {
  const { db, customer } = sampleLedger();
  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without changing the customer', () => {
  const { db, customer } = sampleLedger();
  const result = ledger.recordSettlement(db, 1, 0);

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(customer.totalSettled, 1200);
  assert.equal(customer.balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without changing the customer', () => {
  const { db, customer } = sampleLedger();
  const result = ledger.recordSettlement(db, 1, -500);

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(customer.totalSettled, 1200);
  assert.equal(customer.balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('non-numeric settlement amount is rejected without changing the customer', () => {
  const { db, customer } = sampleLedger();
  const result = ledger.recordSettlement(db, 1, 'not-a-number');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(customer.totalSettled, 1200);
  assert.equal(customer.balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders and settlements use chronological dates and validated numeric amounts', () => {
  const db = sampleOrders();

  assert.deepEqual(orders.list(db).map((order) => order.id), [1, 2, 3]);
  assert.deepEqual(
    orders.list(db, { from: '2022-01-01' }).map((order) => order.id),
    [1, 2]
  );
  assert.deepEqual(
    orders.list(db, { to: '2022-02-01' }).map((order) => order.id),
    [2, 3]
  );

  const { db: ledgerDb, customer } = sampleLedger();
  const result = ledger.recordSettlement(ledgerDb, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const invalidAmount of [0, -500, 'not-a-number', '', null, true, []]) {
    const state = sampleLedger();
    const rejected = ledger.recordSettlement(state.db, 1, invalidAmount);
    assert.equal(rejected.ok, false);
    assert.equal(state.customer.totalSettled, 1200);
    assert.equal(state.customer.balance, 1232.01);
    assert.equal(state.db.settlements.length, 0);
  }
});
