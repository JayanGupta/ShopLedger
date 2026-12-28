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
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [], nextSettlementId: 501
  };
}

function ids(filters) {
  return orders.list(orderDb(), filters).map(function (order) { return order.id; });
}

test('CURRENT BEHAVIOUR: newest calendar date first', function () {
  assert.deepEqual(ids(), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker range uses calendar dates', function () {
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-03-31' }), [1, 2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day first', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 28/12/2021 '), '28/12/2021');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement', function () {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement is numeric', function () {
  const db = customerDb();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements rejected', function () {
  for (const amount of [0, -500]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: nonnumeric settlement rejected', function () {
  const db = customerDb();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('orders sort and filter by calendar date', function () {
  assert.deepEqual(ids(), [1, 2, 3]);
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-03-31' }), [1, 2]);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-01-30' }), [2]);
});

test('settlements accept numeric strings and reject invalid amounts', function () {
  for (const amount of [500, '500']) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, true);
    assert.equal(db.customers[0].totalSettled, 1700);
    assert.equal(db.customers[0].balance, 732.01);
  }
  for (const amount of [0, -500, 'abc', '', null, Infinity]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
