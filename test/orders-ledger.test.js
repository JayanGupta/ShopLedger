const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderData() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function ledgerData() {
  return {
    nextSettlementId: 1,
    settlements: [],
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01
    }]
  };
}

test('CURRENT BEHAVIOUR: orders sort by calendar date', () => {
  assert.deepEqual(orders.list(orderData()).map(o => o.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date bounds compare calendar dates', () => {
  assert.deepEqual(orders.list(orderData(), { from: '2022-01-30' }).map(o => o.id), [1, 2]);
  assert.deepEqual(orders.list(orderData(), { to: '2022-03-15' }).map(o => o.id), [1, 2, 3]);
  assert.deepEqual(orders.list(orderData(), {
    from: '2022-01-30', to: '2022-03-15'
  }).map(o => o.id), [1, 2]);
});

test('CURRENT BEHAVIOUR: date normalization produces day-first strings', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement updates balance', () => {
  const db = ledgerData();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement updates numeric totals', () => {
  const db = ledgerData();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -500]) {
    const db = ledgerData();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, ledgerData());
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = ledgerData();
  assert.equal(ledger.recordSettlement(db, 1, 'oops').ok, false);
  assert.deepEqual(db, ledgerData());
});

test('orders sort and filter by calendar date', () => {
  assert.deepEqual(orders.list(orderData()).map(o => o.id), [1, 2, 3]);
  assert.deepEqual(orders.list(orderData(), {
    from: '2022-01-30', to: '2022-03-15'
  }).map(o => o.id), [1, 2]);
});

test('settlements accept numeric strings and reject invalid amounts', () => {
  const db = ledgerData();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  for (const amount of [0, -500, 'oops']) {
    const invalidDb = ledgerData();
    assert.equal(ledger.recordSettlement(invalidDb, 1, amount).ok, false);
    assert.deepEqual(invalidDb, ledgerData());
  }
});
