const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function customerDb() {
  return { customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }], settlements: [], nextSettlementId: 1 };
}

test('CURRENT BEHAVIOUR: order history sorts by calendar date', () => {
  assert.deepEqual(orders.list(orderDb(), {}).map(o => o.date), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: date picker from and to filters use calendar dates', () => {
  assert.deepEqual(orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-28' }).map(o => o.date), ['30/01/2022']);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first text', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement updates the customer', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500, 'upi', '');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.nextSettlementId, 2);
});

test('CURRENT BEHAVIOUR: string settlement updates the running total numerically', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500', 'upi', '');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -1]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'not-a-number');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('order history sorts and filters by calendar date', () => {
  assert.deepEqual(orders.list(orderDb(), {}).map(o => o.date), ['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepEqual(orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-28' }).map(o => o.date), ['30/01/2022']);
  assert.deepEqual(orders.list(orderDb(), { from: '2022-01-30', to: '2022-01-30' }).map(o => o.date), ['30/01/2022']);
});

test('string settlement is numeric and invalid amounts do not change the customer', () => {
  const db = customerDb();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  for (const amount of ['not-a-number', 'Infinity', '', '  ', 0, -1, true, [], {}]) {
    const before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});
