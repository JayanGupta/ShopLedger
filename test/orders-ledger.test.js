'use strict';

const test = require('node:test');
const assert = require('node:assert');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function settlementDb() {
  return {
    customers: [{
      id: 7,
      name: 'Test Customer',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('orders.list sorts orders newest first by chronological date', function () {
  const result = orders.list(orderDb());
  assert.deepStrictEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
});

test('orders.list applies YYYY-MM-DD from/to filters to DD/MM/YYYY order dates', function () {
  const db = orderDb();
  const result = orders.list(db, { from: '2022-03-01', to: '2022-03-31' });
  assert.deepStrictEqual(result.map(function (order) { return order.date; }), [
    '15/03/2022'
  ]);
});

test('dates.normalizeDateKey returns sortable YYYY-MM-DD keys for picker and stored dates', function () {
  assert.strictEqual(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.strictEqual(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.strictEqual(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement 500 updates the customer totals and balance numerically', function () {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 500, 'cash', 'counter payment');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
  assert.strictEqual(db.settlements.length, 1);
});

test('string settlement "500" is treated numerically and updates the balance correctly', function () {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'JSON amount');

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.customer.totalSettled, 1700);
  assert.strictEqual(result.customer.balance, 732.01);
  assert.strictEqual(result.settlement.amount, 500);
  assert.strictEqual(ledger.listCustomers(db)[0].balance, 732.01);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without changing the ledger', function () {
  [0, -1].forEach(function (amount) {
    const db = settlementDb();
    const result = ledger.recordSettlement(db, 7, amount, 'cash', 'invalid amount');

    assert.deepStrictEqual(result, {
      ok: false,
      error: 'Settlement amount must be greater than zero'
    });
    assert.strictEqual(db.customers[0].totalSettled, 1200);
    assert.strictEqual(db.customers[0].balance, 1232.01);
    assert.strictEqual(db.settlements.length, 0);
  });
});

test('a non-numeric settlement is rejected without changing the ledger', function () {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 7, 'not-a-number', 'upi', 'invalid text');

  assert.deepStrictEqual(result, {
    ok: false,
    error: 'Settlement amount must be greater than zero'
  });
  assert.strictEqual(db.customers[0].totalSettled, 1200);
  assert.strictEqual(db.customers[0].balance, 1232.01);
  assert.strictEqual(db.settlements.length, 0);
});

test('Correct behaviour: orders use real dates and settlements accept only positive numeric amounts', function () {
  const db = orderDb();
  assert.deepStrictEqual(orders.list(db).map(function (order) { return order.date; }), [
    '15/03/2022',
    '30/01/2022',
    '28/12/2021'
  ]);
  assert.deepStrictEqual(orders.list(db, { from: '2022-03-01', to: '2022-03-31' }).map(function (order) { return order.date; }), [
    '15/03/2022'
  ]);

  const customerDb = settlementDb();
  const settled = ledger.recordSettlement(customerDb, 7, '500', 'upi', 'JSON amount');
  assert.strictEqual(settled.ok, true);
  assert.strictEqual(settled.customer.totalSettled, 1700);
  assert.strictEqual(settled.customer.balance, 732.01);
  assert.strictEqual(settled.settlement.amount, 500);

  ['0', '-1', 'not-a-number'].forEach(function (amount) {
    const invalidDb = settlementDb();
    const result = ledger.recordSettlement(invalidDb, 7, amount, 'upi', 'invalid amount');
    assert.strictEqual(result.ok, false);
    assert.strictEqual(invalidDb.customers[0].totalSettled, 1200);
    assert.strictEqual(invalidDb.settlements.length, 0);
  });
});
