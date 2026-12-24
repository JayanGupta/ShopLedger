'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const mixedOrders = [
  { id: 1008, date: '15/03/2022' },
  { id: 1004, date: '30/01/2022' },
  { id: 1001, date: '28/12/2021' }
];

function settlementDb() {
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

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list({ orders: mixedOrders }, {});
  assert.deepEqual(result.map((order) => order.id), [1008, 1004, 1001]);
});

test('FIXED BEHAVIOUR: date-picker from filter excludes older dates', () => {
  const result = orders.list({ orders: mixedOrders }, { from: '2022-02-01' });
  assert.deepEqual(result.map((order) => order.id), [1008]);
});

test('FIXED BEHAVIOUR: date-picker to filter includes dates on or before the selected day', () => {
  const result = orders.list({ orders: mixedOrders }, { to: '2022-02-15' });
  assert.deepEqual(result.map((order) => order.id), [1004, 1001]);
});

test('FIXED BEHAVIOUR: normalizeDateKey returns sortable YYYY-MM-DD keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

test('CURRENT BEHAVIOUR: numeric settlement of 500 lowers Meera balance to 732.01', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'test');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement of "500" is converted to a number', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'test');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without updating the customer', () => {
  for (const amount of [0, -500]) {
    const db = settlementDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'test');

    assert.equal(result.ok, false);
    assert.equal(result.customer, undefined);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('FIXED BEHAVIOUR: non-numeric settlement is rejected without mutation', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'cash', 'test');

  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('Correct behaviour: order dates sort and filter chronologically, and settlements update Meera correctly', () => {
  const sorted = orders.list({ orders: mixedOrders }, {});
  assert.deepEqual(sorted.map((order) => order.id), [1008, 1004, 1001]);

  const filtered = orders.list({ orders: mixedOrders }, {
    from: '2022-02-01',
    to: '2022-03-31'
  });
  assert.deepEqual(filtered.map((order) => order.id), [1008]);
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');

  const numericDb = settlementDb();
  const numeric = ledger.recordSettlement(numericDb, 1, 500, 'upi', 'test');
  assert.equal(numeric.ok, true);
  assert.equal(numeric.customer.balance, 732.01);

  const stringDb = settlementDb();
  const string = ledger.recordSettlement(stringDb, 1, '500', 'upi', 'test');
  assert.equal(string.ok, true);
  assert.equal(string.customer.totalSettled, 1700);
  assert.equal(string.customer.balance, 732.01);

  for (const amount of [0, -500, 'not-a-number', '', true]) {
    const db = settlementDb();
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'test');
    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
