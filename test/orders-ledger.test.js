'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function makeOrdersDb() {
  return {
    orders: [
      { id: 1008, date: '15/03/2022', status: 'completed' },
      { id: 1004, date: '30/01/2022', status: 'completed' },
      { id: 1001, date: '28/12/2021', status: 'completed' }
    ]
  };
}

function makeLedgerDb() {
  const customer = {
    id: 1,
    name: 'Meera Joshi',
    openingBalance: 450,
    totalBilled: 1982.01,
    totalSettled: 1200,
    balance: 1232.01
  };

  return {
    customers: [customer],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list(makeOrdersDb());

  assert.deepEqual(result.map((order) => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: orders.list from filter includes dates on or after the ISO bound', () => {
  const result = orders.list(makeOrdersDb(), { from: '2022-02-01' });

  assert.deepEqual(result.map((order) => order.id), [1008]);
});

test('CURRENT BEHAVIOUR: orders.list to filter includes dates on or before the ISO bound', () => {
  const result = orders.list(makeOrdersDb(), { to: '2022-02-01' });

  assert.deepEqual(result.map((order) => order.id), [1004, 1001]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO input to DD/MM/YYYY form', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement amount 500 updates Meera balance to ₹732.01', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');
});

test('CURRENT BEHAVIOUR: numeric string settlement amount is converted before ledger arithmetic', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON string amount');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: settlement amount 0 is rejected without a ledger entry', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, 0, 'cash', 'zero');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: negative settlement amount is rejected without a ledger entry', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, -500, 'cash', 'negative');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.settlements.length, 0);
});

test('CURRENT BEHAVIOUR: non-numeric string settlement is rejected without ledger mutation', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', 'invalid');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders.list sorts by real date and applies inclusive ISO date bounds', () => {
  const db = makeOrdersDb();

  assert.deepEqual(orders.list(db).map((order) => order.id), [1008, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01' }).map((order) => order.id), [1008]);
  assert.deepEqual(orders.list(db, { to: '2022-02-01' }).map((order) => order.id), [1004, 1001]);
});

test('settlement accepts a numeric JSON string as a number and keeps balance numeric', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'JSON string amount');

  assert.equal(result.ok, true);
  assert.equal(typeof result.customer.totalSettled, 'number');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(typeof result.settlement.amount, 'number');
  assert.equal(result.settlement.amount, 500);
});

test('settlement rejects non-numeric strings without mutating the customer ledger', () => {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', 'invalid');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});
