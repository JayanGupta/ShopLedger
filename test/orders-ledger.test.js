const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDatabase() {
  return { orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ] };
}

function ledgerDatabase() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

function ids(list) {
  return list.map(order => order.id);
}

test('CURRENT BEHAVIOUR: orders sort by calendar date', () => {
  const db = orderDatabase();
  assert.deepEqual(ids(orders.list(db)), [1, 2, 3]);
  assert.deepEqual(ids(db.orders), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: from filter compares calendar dates', () => {
  assert.deepEqual(ids(orders.list(orderDatabase(), { from: '2022-02-01' })), [1]);
});

test('CURRENT BEHAVIOUR: to filter compares calendar dates', () => {
  assert.deepEqual(ids(orders.list(orderDatabase(), { to: '2022-02-28' })), [2, 3]);
});

test('CURRENT BEHAVIOUR: combined date filters include boundaries', () => {
  assert.deepEqual(ids(orders.list(orderDatabase(), {
    from: '2022-01-20', to: '2022-03-20'
  })), [1, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first text', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(null), '');
  assert.equal(dates.normalizeDateKey('2022-99-40'), '40/99/2022');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces the balance', () => {
  const db = ledgerDatabase();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.nextSettlementId, 502);
  assert.equal(db.settlements.length, 1);
});

test('CURRENT BEHAVIOUR: string settlement is added numerically', () => {
  const db = ledgerDatabase();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

for (const amount of [0, -5]) {
  test(`CURRENT BEHAVIOUR: settlement ${amount} is rejected`, () => {
    const db = ledgerDatabase();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.deepEqual(db, before);
  });
}

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = ledgerDatabase();
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 1, 'not-a-number');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.deepEqual(db, before);
});

test('Orders sort and filter by calendar date', () => {
  const db = orderDatabase();
  assert.deepEqual(ids(orders.list(db)), [1, 2, 3]);
  assert.deepEqual(ids(orders.list(db, { from: '2022-02-01' })), [1]);
  assert.deepEqual(ids(orders.list(db, { to: '2022-02-28' })), [2, 3]);
  assert.deepEqual(ids(orders.list(db, { from: '2022-01-30', to: '2022-03-15' })), [1, 2]);
});

test('Khata settlements use numeric amounts and reject invalid values', () => {
  for (const amount of [500, '500']) {
    const result = ledger.recordSettlement(ledgerDatabase(), 1, amount);
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  }
  for (const amount of [0, -5, 'not-a-number', '', null, Infinity]) {
    const db = ledgerDatabase();
    const before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});
