'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function order(id, date) {
  return { id, date, status: 'completed', customer: 'Meera', items: [] };
}

function customerDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 1,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }],
    settlements: []
  };
}

const datedDb = {
  orders: [
    order(1, '15/03/2022'),
    order(2, '30/01/2022'),
    order(3, '28/12/2021')
  ]
};

test('FIXED BEHAVIOUR: orders.list sorts DD/MM/YYYY dates newest first', () => {
  assert.deepEqual(orders.list(datedDb).map(o => o.id), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: date-picker from/to filters use real DD/MM/YYYY dates', () => {
  const filtered = orders.list(datedDb, { from: '2022-03-01', to: '2022-03-31' });
  assert.deepEqual(filtered.map(o => o.id), [1]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO date to DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement amount 500 updates Meera balance to 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'cash', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement amount is converted to a number', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected', () => {
  for (const amount of [0, -500]) {
    const result = ledger.recordSettlement(customerDb(), 1, amount, 'cash', 'payment');
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
  }
});

test('FIXED BEHAVIOUR: non-numeric settlement amount is rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'cash', 'payment');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
});

test('FIXED BEHAVIOUR: orders.list sorts newest first and filters picker dates by real date', () => {
  assert.deepEqual(orders.list(datedDb).map(o => o.id), [1, 2, 3]);
  const marchOrders = orders.list(datedDb, { from: '2022-03-01', to: '2022-03-31' });
  assert.deepEqual(marchOrders.map(o => o.id), [1]);
});

test('FIXED BEHAVIOUR: string settlement is numeric and invalid amounts are rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'cash', 'payment');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -500, 'not-a-number']) {
    const invalid = ledger.recordSettlement(customerDb(), 1, amount, 'cash', 'payment');
    assert.equal(invalid.ok, false);
    assert.equal(invalid.error, 'Settlement amount must be greater than zero');
  }
});
