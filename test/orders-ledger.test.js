'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function mixedDateDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function ledgerDb() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('orders.list returns mixed DD/MM/YYYY dates newest first by calendar date', function () {
  const result = orders.list(mixedDateDb());
  assert.deepEqual(result.map(function (order) { return order.id; }), [1, 2, 3]);
});

test('orders.list from filter includes only dates on or after an ISO date-picker value', function () {
  const result = orders.list(mixedDateDb(), { from: '2022-03-01' });
  assert.deepEqual(result.map(function (order) { return order.id; }), [1]);
});

test('orders.list to filter includes only dates on or before an ISO date-picker value', function () {
  const result = orders.list(mixedDateDb(), { to: '2022-02-01' });
  assert.deepEqual(result.map(function (order) { return order.id; }), [2, 3]);
});

test('orders.list applies an ISO year range by calendar date', function () {
  const result = orders.list(mixedDateDb(), {
    from: '2022-01-01',
    to: '2022-12-31'
  });
  assert.deepEqual(result.map(function (order) { return order.id; }), [1, 2]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts picker dates and passes through other text', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('invalid'), 'invalid');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement adds 500 and recomputes the customer balance', function () {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'receipt');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.settlement.id, 501);
  assert.equal(db.nextSettlementId, 502);
  assert.equal(db.settlements.length, 1);
});

test('ledger.recordSettlement treats a numeric string amount as a number', function () {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'receipt');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.customer.totalSettled, 'number');
});

test('CURRENT BEHAVIOUR: zero and negative settlement amounts are rejected without changing the ledger', function () {
  for (const amount of [0, -50]) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'receipt');

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 501);
  }
});

test('ledger.recordSettlement rejects a non-numeric string without changing the ledger', function () {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', 'receipt');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
  assert.equal(db.nextSettlementId, 501);
});

test('FIXED BEHAVIOUR: order dates are chronological and settlement amounts are numeric and validated', function () {
  const stringSettlementDb = ledgerDb();
  const stringSettlement = ledger.recordSettlement(stringSettlementDb, 1, '500', 'upi', 'receipt');
  const invalidSettlementResults = [0, -50, 'not-a-number'].map(function (amount) {
    return ledger.recordSettlement(ledgerDb(), 1, amount, 'upi', 'receipt').ok;
  });

  const observed = {
    defaultOrderIds: orders.list(mixedDateDb()).map(function (order) { return order.id; }),
    marchFromOrderIds: orders.list(mixedDateDb(), { from: '2022-03-01' }).map(function (order) { return order.id; }),
    februaryToOrderIds: orders.list(mixedDateDb(), { to: '2022-02-01' }).map(function (order) { return order.id; }),
    year2022OrderIds: orders.list(mixedDateDb(), { from: '2022-01-01', to: '2022-12-31' }).map(function (order) { return order.id; }),
    stringSettlement: {
      ok: stringSettlement.ok,
      totalSettled: stringSettlement.customer.totalSettled,
      balance: stringSettlement.customer.balance,
      amount: stringSettlement.settlement.amount
    },
    invalidSettlementResults: invalidSettlementResults
  };

  assert.deepEqual(observed, {
    defaultOrderIds: [1, 2, 3],
    marchFromOrderIds: [1],
    februaryToOrderIds: [2, 3],
    year2022OrderIds: [1, 2],
    stringSettlement: {
      ok: true,
      totalSettled: 1700,
      balance: 732.01,
      amount: 500
    },
    invalidSettlementResults: [false, false, false]
  });
});
