const test = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const mixedDb = {
  orders: [
    { id: 1, date: '15/03/2022', customer: 'March' },
    { id: 2, date: '30/01/2022', customer: 'January' },
    { id: 3, date: '28/12/2021', customer: 'December' }
  ]
};

test('CURRENT BEHAVIOUR: orders.list sorts mixed DD/MM/YYYY dates newest first', () => {
  assert.deepEqual(orders.list(mixedDb).map((order) => order.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: orders.list from/to filters use chronological date keys', () => {
  assert.deepEqual(orders.list(mixedDb, { from: '2022-01-01' }).map((order) => order.id), [1, 2]);
  assert.deepEqual(orders.list(mixedDb, { to: '2022-01-31' }).map((order) => order.id), [2, 3]);
  assert.deepEqual(orders.list(mixedDb, { from: '2021-12-29', to: '2022-02-01' }).map((order) => order.id), [2]);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO dates to DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

function settlementDb() {
  return {
    nextSettlementId: 501,
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: numeric settlement amount updates Meera to ₹732.01', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', 'numeric');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement amount is converted to a number', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'string');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero settlement is rejected', () => {
  const result = ledger.recordSettlement(settlementDb(), 1, 0, 'upi', 'zero');
  assert.equal(result.ok, false);
  assert.match(result.error, /greater than zero/);
});

test('CURRENT BEHAVIOUR: negative settlement is rejected', () => {
  const result = ledger.recordSettlement(settlementDb(), 1, -1, 'upi', 'negative');
  assert.equal(result.ok, false);
  assert.match(result.error, /greater than zero/);
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 1, 'abc', 'upi', 'invalid');
  assert.equal(result.ok, false);
  assert.match(result.error, /greater than zero/);
});

test('invoice and history fixes: dates sort and filter chronologically, settlements coerce numeric strings', () => {
  assert.deepEqual(orders.list(mixedDb).map((order) => order.id), [1, 2, 3]);
  assert.deepEqual(orders.list(mixedDb, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id), [2]);
  assert.deepEqual(orders.list(mixedDb, { to: '2022-01-31' }).map((order) => order.id), [2, 3]);

  const db = settlementDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', 'string amount');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(ledger.recordSettlement(settlementDb(), 1, 'abc', 'upi', 'invalid').ok, false);
});
