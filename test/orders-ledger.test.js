'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function ordersDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022', customer: 'March' },
      { id: 2, date: '30/01/2022', customer: 'January' },
      { id: 3, date: '28/12/2021', customer: 'December' }
    ]
  };
}

function settlementDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }]
  };
}

test('orders.list default order is newest first by calendar date', function () {
  const result = orders.list(ordersDb());
  assert.deepEqual(result.map(function (order) { return order.id; }), [1, 2, 3]);
});

test('orders.list applies ISO from/to date-picker filters chronologically', function () {
  const db = ordersDb();
  assert.deepEqual(
    orders.list(db, { from: '2022-02-01' }).map(function (order) { return order.id; }),
    [1]
  );
  assert.deepEqual(
    orders.list(db, { to: '2022-02-28' }).map(function (order) { return order.id; }),
    [2, 3]
  );
  assert.deepEqual(
    orders.list(db, { from: '2022-02-01', to: '2022-02-28' }).map(function (order) { return order.id; }),
    []
  );
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO input but passes other strings through', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 2022-01-30 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-03'), '2022-03');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement amount 500 updates Meera balance to 732.01', function () {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'receipt');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('string settlement amount is converted before updating the customer ledger', function () {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'receipt');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without ledger changes', function () {
  for (const amount of [0, -1]) {
    const db = settlementDb();
    const result = ledger.recordSettlement(db, 7, amount, 'upi', 'receipt');

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('nonnumeric settlement amount is rejected without changing the ledger', function () {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 'abc', 'upi', 'receipt');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders.list sorts mixed DD/MM/YYYY dates by calendar date', function () {
  const result = orders.list(ordersDb());
  assert.deepEqual(result.map(function (order) { return order.id; }), [1, 2, 3]);
});

test('orders.list applies ISO date-picker from/to boundaries chronologically', function () {
  const db = ordersDb();
  assert.deepEqual(
    orders.list(db, { from: '2022-02-01' }).map(function (order) { return order.id; }),
    [1]
  );
  assert.deepEqual(
    orders.list(db, { to: '2022-02-28' }).map(function (order) { return order.id; }),
    [2, 3]
  );
  assert.deepEqual(
    orders.list(db, { from: '2022-02-01', to: '2022-02-28' }).map(function (order) { return order.id; }),
    []
  );
});

test('ledger treats JSON string settlement amount as a number', function () {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'receipt');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('ledger rejects zero, negative, and nonnumeric settlement amounts', function () {
  for (const amount of [0, -1, 'abc']) {
    const db = settlementDb();
    const result = ledger.recordSettlement(db, 7, amount, 'upi', 'receipt');

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
