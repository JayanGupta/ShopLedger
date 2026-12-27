'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function dateDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022' },
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' }
    ]
  };
}

function customerDb() {
  return {
    nextSettlementId: 505,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('orders.list sorts newest first by calendar date', () => {
  assert.deepEqual(orders.list(dateDb()).map(order => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('orders.list applies date-picker from filter by calendar date', () => {
  assert.deepEqual(orders.list(dateDb(), { from: '2022-01-01' }).map(order => order.date), [
    '15/03/2022', '30/01/2022'
  ]);
});

test('orders.list applies date-picker to filter by calendar date', () => {
  assert.deepEqual(orders.list(dateDb(), { to: '2022-02-01' }).map(order => order.date), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO date but leaves stored date format', () => {
  assert.equal(dates.normalizeDateKey('2022-01-05'), '05/01/2022');
  assert.equal(dates.normalizeDateKey(' 28/12/2021 '), '28/12/2021');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates Meera balance to 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'Payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string settlement 500 is converted before updating totalSettled and balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'Payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected without changing balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 0, 'upi', 'Payment');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected without changing balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, -5, 'upi', 'Payment');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
});

test('non-numeric settlement is rejected without changing ledger values', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'not-money', 'upi', 'Payment');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders use calendar dates and string settlement amounts are validated as numbers', () => {
  const db = dateDb();
  assert.deepEqual(orders.list(db).map(order => order.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map(order => order.date), [
    '15/03/2022', '30/01/2022'
  ]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map(order => order.date), [
    '30/01/2022', '28/12/2021'
  ]);

  const customer = customerDb();
  const result = ledger.recordSettlement(customer, 1, '500', 'upi', 'Payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -5, 'not-money']) {
    const invalidDb = customerDb();
    const invalid = ledger.recordSettlement(invalidDb, 1, amount, 'upi', 'Payment');
    assert.equal(invalid.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
