'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

function makeOrdersDb() {
  return {
    orders: [
      { id: 1001, date: '28/12/2021' },
      { id: 1004, date: '30/01/2022' },
      { id: 1008, date: '15/03/2022' }
    ]
  };
}

function makeLedgerDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200
    }]
  };
}

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', function () {
  const result = orders.list(makeOrdersDb());
  assert.deepEqual(result.map(function (order) { return order.id; }), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: orders.list includes dates on and after a YYYY-MM-DD from filter', function () {
  const result = orders.list(makeOrdersDb(), { from: '2022-01-01' });
  assert.deepEqual(result.map(function (order) { return order.id; }), [1008, 1004]);
});

test('CURRENT BEHAVIOUR: orders.list includes dates on and before a YYYY-MM-DD to filter', function () {
  const result = orders.list(makeOrdersDb(), { to: '2022-01-30' });
  assert.deepEqual(result.map(function (order) { return order.id; }), [1004, 1001]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey returns sortable ISO keys for stored and picker dates', function () {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('30/01/2022'), '2022-01-30');
  assert.equal(dates.normalizeDateKey('28/12/2021'), '2021-12-28');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement adds a numeric settlement to Meera account', function () {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement treats a string amount as a number', function () {
  const db = makeLedgerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(typeof result.settlement.amount, 'number');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero, negative, and non-numeric amounts without mutation', function (t) {
  [0, -1, 'not-a-number'].forEach(function (amount) {
    t.test('CURRENT BEHAVIOUR: rejects settlement amount ' + amount, function () {
      const db = makeLedgerDb();
      const result = ledger.recordSettlement(db, 1, amount, 'upi', 'invalid payment');

      assert.equal(result.ok, false);
      assert.match(result.error, /greater than zero/);
      assert.equal(db.customers[0].totalSettled, 1200);
      assert.equal(db.settlements.length, 0);
      assert.equal(db.nextSettlementId, 501);
    });
  });
});
