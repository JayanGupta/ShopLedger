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
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

function ids(list) {
  return list.map(function (order) { return order.id; });
}

test('CURRENT BEHAVIOUR: default order is newest first', function () {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: ISO date filters compare chronological dates', function () {
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-01-30' })), [1, 2]);
  assert.deepEqual(ids(orders.list(orderDb(), { to: '2022-01-30' })), [2, 3]);
  assert.deepEqual(ids(orders.list(orderDb(), {
    from: '2022-01-30', to: '2022-03-15'
  })), [1, 2]);
});

test('CURRENT BEHAVIOUR: date normalization returns day-first strings', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-99-45'), '45/99/2022');
  assert.equal(dates.normalizeDateKey(null), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces balance', function () {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement is added numerically', function () {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', function () {
  for (const amount of [0, -500]) {
    const db = ledgerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, ledgerDb());
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', function () {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, ledgerDb());
});

test('Orders sort and filter by chronological date', function () {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-01-30' })), [1, 2]);
  assert.deepEqual(ids(orders.list(orderDb(), { to: '2022-01-30' })), [2, 3]);
  assert.deepEqual(ids(orders.list(orderDb(), {
    from: '2022-01-30', to: '2022-03-15'
  })), [1, 2]);
});

test('String settlement is added numerically', function () {
  const db = ledgerDb();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
});

test('Invalid settlements leave the ledger unchanged', function () {
  for (const amount of [0, -500, 'abc', '', null, Infinity]) {
    const db = ledgerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, ledgerDb());
  }
});
