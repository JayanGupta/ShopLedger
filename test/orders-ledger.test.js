'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function sampleOrders() {
  return {
    orders: [
      { id: 3, date: '28/12/2021', status: 'completed' },
      { id: 2, date: '30/01/2022', status: 'completed' },
      { id: 1, date: '15/03/2022', status: 'completed' }
    ]
  };
}

function sampleLedger() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }],
    nextSettlementId: 501,
    settlements: []
  };
}

test('FIXED BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  const result = orders.list(sampleOrders(), { status: 'all' });
  assert.deepEqual(result.map((entry) => entry.id), [1, 2, 3]);
});

test('FIXED BEHAVIOUR: orders.list applies YYYY-MM-DD picker bounds by calendar date', () => {
  const fromResult = orders.list(sampleOrders(), { status: 'all', from: '2022-01-01' });
  const rangeResult = orders.list(sampleOrders(), { status: 'all', from: '2022-01-01', to: '2022-02-01' });

  assert.deepEqual(fromResult.map((entry) => entry.id), [1, 2]);
  assert.deepEqual(rangeResult.map((entry) => entry.id), [2]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO strings but does not make a sortable key', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement amount updates Meera balance to 732.01', () => {
  const db = sampleLedger();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: string settlement amount is converted before ledger arithmetic', () => {
  const db = sampleLedger();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('FIXED BEHAVIOUR: zero, negative, and non-numeric settlements are rejected', () => {
  const zeroDb = sampleLedger();
  const negativeDb = sampleLedger();
  const textDb = sampleLedger();

  const zero = ledger.recordSettlement(zeroDb, 1, 0, 'upi', '');
  const negative = ledger.recordSettlement(negativeDb, 1, -10, 'upi', '');
  const text = ledger.recordSettlement(textDb, 1, 'nope', 'upi', '');

  assert.deepEqual({ ok: zero.ok, error: zero.error }, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual({ ok: negative.ok, error: negative.error }, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual({ ok: text.ok, error: text.error }, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.equal(textDb.customers[0].totalSettled, 1200);
  assert.equal(textDb.customers[0].balance, 1232.01);
  assert.equal(textDb.settlements.length, 0);
});


test('Orders sort newest first by real calendar date', () => {
  const result = orders.list(sampleOrders(), { status: 'all' });
  assert.deepEqual(result.map((entry) => entry.id), [1, 2, 3]);
});

test('Date picker ISO bounds filter DD/MM/YYYY order dates correctly', () => {
  const fromResult = orders.list(sampleOrders(), { status: 'all', from: '2022-01-01' });
  const rangeResult = orders.list(sampleOrders(), { status: 'all', from: '2022-01-01', to: '2022-02-01' });

  assert.deepEqual(fromResult.map((entry) => entry.id), [1, 2]);
  assert.deepEqual(rangeResult.map((entry) => entry.id), [2]);
});

test('Settlement converts JSON string amount to a number and leaves Meera at 732.01', () => {
  const db = sampleLedger();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');
});

test('Settlement rejects zero, negative, and non-numeric amounts without changing the ledger', () => {
  for (const amount of [0, -10, 'nope']) {
    const db = sampleLedger();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', '');

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
