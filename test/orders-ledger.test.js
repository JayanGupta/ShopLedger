'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function history() {
  return {
    orders: [
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '15/03/2022' },
      { id: 1, date: '28/12/2021' }
    ]
  };
}

function account() {
  return {
    customers: [{
      id: 1, name: 'Test Account', openingBalance: 432.01, totalBilled: 2000,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 1
  };
}

test('CURRENT BEHAVIOUR: mixed order dates', () => {
  const listed = orders.list(history());
  assert.deepEqual(listed.map(order => order.date), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: ISO date range', () => {
  const listed = orders.list(history(), { from: '2022-01-30', to: '2022-03-15' });
  assert.deepEqual(listed.map(order => order.id), [3, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

for (const amount of [500, '500']) {
  test('CURRENT BEHAVIOUR: ' + typeof amount + ' payment of 500', () => {
    const db = account();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, true);
    assert.equal(db.customers[0].totalSettled, 1700);
    assert.equal(db.customers[0].balance, 732.01);
    assert.equal(db.settlements[0].amount, 500);
  });
}

test('CURRENT BEHAVIOUR: invalid payments', () => {
  for (const amount of [0, -1, 'invalid', NaN, Infinity, -Infinity, 'Infinity']) {
    const db = account();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false, String(amount));
    assert.deepEqual(db, account(), String(amount));
  }
});

test('history sorts newest first across months and years without changing stored orders', () => {
  const db = history();
  const listed = orders.list(db);
  assert.deepEqual(listed.map(order => order.id), [3, 2, 1]);
  assert.deepEqual(db, history());
});

test('orders on the same date keep their input order', () => {
  const db = { orders: [7, 5, 9].map(id => ({ id, date: '31/01/2022' })) };
  assert.deepEqual(orders.list(db).map(order => order.id), [7, 5, 9]);
});

test('date range includes both endpoints and intervening dates across a year boundary', () => {
  const db = history();
  db.orders.push({ id: 4, date: '27/12/2021' }, { id: 5, date: '16/03/2022' });
  const listed = orders.list(db, { from: '2021-12-28', to: '2022-03-15' });
  assert.deepEqual(listed.map(order => order.id), [3, 2, 1]);
});

test('equal ISO boundaries select only that day', () => {
  const listed = orders.list(history(), { from: '2022-01-30', to: '2022-01-30' });
  assert.deepEqual(listed.map(order => order.id), [2]);
});

test('from-only filter includes its boundary and later months', () => {
  const listed = orders.list(history(), { from: '2022-01-30' });
  assert.deepEqual(listed.map(order => order.id), [3, 2]);
});

test('to-only filter includes its boundary and earlier years', () => {
  const listed = orders.list(history(), { to: '2022-01-30' });
  assert.deepEqual(listed.map(order => order.id), [2, 1]);
});

test('normalized keys compare chronologically across both date formats', () => {
  assert.ok(dates.normalizeDateKey('31/12/2021') < dates.normalizeDateKey('2022-01-01'));
  assert.equal(dates.normalizeDateKey('2024-02-29'), dates.normalizeDateKey('29/02/2024'));
});

test('both date formats preserve the April fiscal year boundary', () => {
  for (const date of ['31/03/2022', '2022-03-31']) {
    assert.equal(dates.getFiscalYear(date), 'FY21-22');
  }
  for (const date of ['01/04/2022', '2022-04-01']) {
    assert.equal(dates.getFiscalYear(date), 'FY22-23');
  }
});

test('numeric and string payments agree in the ledger and customer list', () => {
  for (const amount of [500, '500']) {
    const db = account();
    const result = ledger.recordSettlement(db, '1', amount, 'upi');
    assert.equal(result.ok, true);
    assert.equal(result.settlement.amount, 500);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
  }
});

test('invalid payments leave prior settlements and the next ID intact', () => {
  const db = account();
  ledger.recordSettlement(db, 1, '500');
  const before = structuredClone(db);
  for (const amount of [0, '0', -1, '-0.01', '', '  ', '500x', NaN, Infinity, -Infinity, '1e309', null, true]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, before, String(amount));
  }
});
