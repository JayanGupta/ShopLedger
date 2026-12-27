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

function ledgerDb() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    nextSettlementId: 501,
    settlements: []
  };
}

function ids(list) {
  return list.map(order => order.id);
}

test('CURRENT BEHAVIOUR: orders sort by real dates', () => {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: ISO range uses chronological comparison', () => {
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-28' })), [2]);
});

test('CURRENT BEHAVIOUR: date normalization returns display format', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('30/01/2022'), '30/01/2022');
  assert.equal(dates.normalizeDateKey('bad-date'), 'bad-date');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera balance', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement is added numerically', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

for (const amount of [0, -5]) {
  test(`CURRENT BEHAVIOUR: settlement ${amount} is rejected`, () => {
    const db = ledgerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, ledgerDb());
  });
}

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, ledgerDb());
});

test('Order history sorts by real date newest first', () => {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
});

test('Date picker bounds include only orders in the real date range', () => {
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-28' })), [2]);
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-01-30', to: '2022-03-15' })), [1, 2]);
});

for (const amount of [500, '500']) {
  test(`Settlement ${typeof amount} amount produces Meera's correct balance`, () => {
    const db = ledgerDb();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  });
}

test('Invalid settlement amounts are rejected without changing the ledger', () => {
  for (const amount of [0, -5, 'abc', '', ' ', Infinity, null]) {
    const db = ledgerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, ledgerDb());
  }
});
