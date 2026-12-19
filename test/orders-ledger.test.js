'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const orderRoute = require('../routes/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const sampleOrders = [
  { id: 1, date: '15/03/2022' },
  { id: 2, date: '30/01/2022' },
  { id: 3, date: '28/12/2021' }
];

function customerDb() {
  return {
    customers: [{
      id: 7, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01, creditLimit: 5000
    }],
    settlements: [], nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  assert.deepEqual(orders.list({ orders: sampleOrders }).map(o => o.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
});

test('CURRENT BEHAVIOUR: orders.list applies date-picker filters chronologically', () => {
  assert.deepEqual(orders.list({ orders: sampleOrders }, {
    from: '2022-02-01', to: '2022-03-31'
  }).map(o => o.date), ['15/03/2022']);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO input to day-first text', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates Meera to ₹732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'cash-in');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement amount is added numerically', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'cash-in');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('CURRENT BEHAVIOUR: zero, negative, and non-numeric amounts reject', () => {
  for (const amount of [0, -1]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 7, amount).ok, false);
    assert.equal(db.settlements.length, 0);
  }
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number');
  assert.equal(result.ok, false);
  assert.equal(db.settlements.length, 0);
});

test('FIX: orders.list sorts chronologically and filters inclusive date-picker ranges', () => {
  assert.deepEqual(orders.list({ orders: sampleOrders }).map(o => o.date), [
    '15/03/2022', '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orders.list({ orders: sampleOrders }, {
    from: '2022-02-01', to: '2022-03-31'
  }).map(o => o.date), ['15/03/2022']);
});

test('FIX: settlement amounts are numeric and invalid values are rejected', () => {
  const numericDb = customerDb();
  const numeric = ledger.recordSettlement(numericDb, 7, 500);
  assert.equal(numeric.ok, true);
  assert.equal(numeric.customer.totalSettled, 1700);
  assert.equal(numeric.customer.balance, 732.01);

  const stringDb = customerDb();
  const string = ledger.recordSettlement(stringDb, 7, '500');
  assert.equal(string.ok, true);
  assert.equal(string.customer.totalSettled, 1700);
  assert.equal(string.customer.balance, 732.01);
  for (const amount of [0, -1, 'not-a-number', NaN, Infinity, '', null, true]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 7, amount).ok, false);
    assert.equal(db.settlements.length, 0);
  }
});

test('FIX: order route accepts only supported statuses', () => {
  assert.equal(orderRoute.normalizeOrderStatus(undefined), 'completed');
  assert.equal(orderRoute.normalizeOrderStatus(null), 'completed');
  assert.equal(orderRoute.normalizeOrderStatus('pending'), 'pending');
  for (const invalid of ['cancelled', 'unknown', 1]) {
    assert.equal(orderRoute.normalizeOrderStatus(invalid), null);
  }
});

test('FIX: settlement totals are rounded to cents', () => {
  const db = customerDb();
  db.customers[0].totalSettled = 1200.01;
  const result = ledger.recordSettlement(db, 7, 0.1);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1200.11);
  assert.equal(result.customer.balance, 1231.9);
});
