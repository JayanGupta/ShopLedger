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

function sampleCustomer() {
  return {
    nextSettlementId: 1,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 232.01,
      totalBilled: 2200,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('orders.list sorts mixed DD/MM/YYYY dates by calendar date', () => {
  const result = orders.list(sampleOrders());
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('YYYY-MM-DD from filter keeps dates on or after the date', () => {
  const result = orders.list(sampleOrders(), { from: '2022-01-01' });
  assert.deepEqual(result.map((order) => order.id), [1, 2]);
});

test('YYYY-MM-DD to filter keeps dates on or before the date', () => {
  const result = orders.list(sampleOrders(), { to: '2022-01-30' });
  assert.deepEqual(result.map((order) => order.id), [2, 3]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO dates to unpadded day/month/year', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 reduces Meera balance to 732.01', () => {
  const db = sampleCustomer();
  const result = ledger.recordSettlement(db, 7, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string settlement 500 is treated as numeric and updates balance correctly', () => {
  const db = sampleCustomer();
  const result = ledger.recordSettlement(db, 7, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without changing the customer', () => {
  const db = sampleCustomer();
  const result = ledger.recordSettlement(db, 7, 0);
  assert.equal(result.ok, false);
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].totalSettled, 1200);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without changing the customer', () => {
  const db = sampleCustomer();
  const result = ledger.recordSettlement(db, 7, -25);
  assert.equal(result.ok, false);
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].totalSettled, 1200);
});

test('non-numeric settlement is rejected without changing the customer', () => {
  const db = sampleCustomer();
  const result = ledger.recordSettlement(db, 7, 'not-money');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
});

test('FIXED BEHAVIOUR: orders sort newest first by real date', () => {
  const result = orders.list(sampleOrders());
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD from filter keeps dates on or after the date', () => {
  const result = orders.list(sampleOrders(), { from: '2022-01-01' });
  assert.deepEqual(result.map((order) => order.id), [1, 2]);
});

test('FIXED BEHAVIOUR: YYYY-MM-DD to filter keeps dates on or before the date', () => {
  const result = orders.list(sampleOrders(), { to: '2022-01-30' });
  assert.deepEqual(result.map((order) => order.id), [2, 3]);
});

test('FIXED BEHAVIOUR: string settlement is numeric and leaves Meera at 732.01', () => {
  const db = sampleCustomer();
  const result = ledger.recordSettlement(db, 7, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: zero, negative and non-numeric settlements are rejected', () => {
  for (const amount of [0, -25, 'not-money']) {
    const db = sampleCustomer();
    const result = ledger.recordSettlement(db, 7, amount);
    assert.equal(result.ok, false, `amount ${String(amount)} should be rejected`);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
