'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022', status: 'completed', customer: 'March' },
      { id: 2, date: '30/01/2022', status: 'completed', customer: 'January' },
      { id: 3, date: '28/12/2021', status: 'completed', customer: 'December' }
    ]
  };
}

function customerDb() {
  return {
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list(orderDb(), {});
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('orders.list applies YYYY-MM-DD date-picker filters chronologically', () => {
  const result = orders.list(orderDb(), { from: '2022-03-01', to: '2022-03-31' });
  assert.deepEqual(result.map((order) => order.id), [1]);
});

test('dates.normalizeDateKey returns sortable keys and preserves fiscal-year results', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('30/01/2022'), '2022-01-30');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance correctly', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash', 'Payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('ledger.recordSettlement converts string settlement amounts to numbers', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', 'Payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -500]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 7, amount, 'cash', 'Payment');
    assert.equal(result.ok, false);
    assert.match(result.error, /greater than zero/);
    assert.equal(db.settlements.length, 0);
  }
});

test('ledger.recordSettlement rejects non-numeric settlement amounts', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'cash', 'Payment');

  assert.equal(result.ok, false);
  assert.equal(result.customer, undefined);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('REGRESSION: order dates sort and filter chronologically', () => {
  const db = orderDb();
  const all = orders.list(db, {});
  const march = orders.list(db, { from: '2022-03-01', to: '2022-03-31' });

  assert.deepEqual(all.map((order) => order.id), [1, 2, 3]);
  assert.deepEqual(march.map((order) => order.id), [1]);
});

test('REGRESSION: settlement amounts become numbers and invalid values are rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'cash', 'Payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -500, 'not-a-number']) {
    const invalidDb = customerDb();
    const invalidResult = ledger.recordSettlement(invalidDb, 7, amount, 'cash', 'Payment');
    assert.equal(invalidResult.ok, false);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
