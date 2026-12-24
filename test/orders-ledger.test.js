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

function customerDb() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
    }],
    nextSettlementId: 1,
    settlements: []
  };
}

function ids(list) {
  return list.map(order => order.id);
}

test('CURRENT BEHAVIOUR: orders sort newest first', () => {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker filters compare chronologically', () => {
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-02-01' })), [1]);
  assert.deepEqual(ids(orders.list(orderDb(), { to: '2022-02-28' })), [2, 3]);
  assert.deepEqual(ids(orders.list(orderDb(), {
    from: '2022-02-01', to: '2022-03-31'
  })), [1]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first text', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement updates balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement updates numeric totals', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -500]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: nonnumeric settlement is rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('Orders sort and filter chronologically', () => {
  assert.deepEqual(ids(orders.list(orderDb())), [1, 2, 3]);
  assert.deepEqual(ids(orders.list(orderDb(), { from: '2022-02-01' })), [1]);
  assert.deepEqual(ids(orders.list(orderDb(), { to: '2022-02-28' })), [2, 3]);
  assert.deepEqual(ids(orders.list(orderDb(), {
    from: '2022-01-30', to: '2022-03-15'
  })), [1, 2]);
});

test('Numeric and string settlements produce the same balance', () => {
  for (const amount of [500, '500']) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, true);
    assert.equal(db.customers[0].totalSettled, 1700);
    assert.equal(db.customers[0].balance, 732.01);
    assert.equal(db.settlements[0].amount, 500);
  }
});

test('Invalid settlements leave the ledger unchanged', () => {
  for (const amount of [0, -500, 'abc', '', null, Infinity, NaN, true]) {
    const db = customerDb();
    const before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});
