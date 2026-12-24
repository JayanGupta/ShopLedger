'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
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

function ledgerDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('CURRENT BEHAVIOUR: normalizeDateKey converts date-picker strings and leaves DD/MM/YYYY strings unchanged', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement adds a numeric amount and updates Meera balance', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero and negative amounts without mutation', () => {
  for (const amount of [0, -500]) {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 7, amount);

    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
    assert.equal(db.nextSettlementId, 501);
  }
});

test('orders.list sorts mixed DD/MM/YYYY dates newest first by real date', () => {
  assert.deepEqual(orders.list(orderDb()).map((order) => order.id), [1, 2, 3]);
});

test('orders.list applies YYYY-MM-DD from and to bounds to DD/MM/YYYY dates', () => {
  assert.deepEqual(
    orders.list(orderDb(), { from: '2022-02-01' }).map((order) => order.id),
    [1]
  );
  assert.deepEqual(
    orders.list(orderDb(), { to: '2022-02-01' }).map((order) => order.id),
    [2, 3]
  );
});

test('ledger.recordSettlement converts a numeric string and rejects invalid amounts', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', 'payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);

  for (const amount of [0, -500, 'not-a-number', '']) {
    const invalidDb = ledgerDb();
    const invalidResult = ledger.recordSettlement(invalidDb, 7, amount);

    assert.equal(invalidResult.ok, false, `expected ${JSON.stringify(amount)} to be rejected`);
    assert.equal(invalidDb.customers[0].totalSettled, 1200);
    assert.equal(invalidDb.customers[0].balance, 1232.01);
    assert.equal(invalidDb.settlements.length, 0);
  }
});
