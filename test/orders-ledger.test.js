const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const orderDb = {
  orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ]
};

function orderIds(filters) {
  return orders.list(orderDb, filters).map(order => order.id);
}

function customerDb() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('order history sorts newest first by calendar date', () => {
  assert.deepEqual(orderIds(), [1, 2, 3]);
});

test('ISO filters select an inclusive calendar range', () => {
  assert.deepEqual(orderIds({ from: '2022-03-15' }), [1]);
  assert.deepEqual(orderIds({ to: '2022-01-30' }), [2, 3]);
  assert.deepEqual(orderIds({ from: '2022-01-30', to: '2022-03-15' }), [1, 2]);
});

test('normalizeDateKey returns ISO keys for both formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: a numeric settlement leaves a balance of 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
});

test('a numeric string settlement leaves a balance of 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without mutation', () => {
  for (const amount of [0, -500]) {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 1, amount);

    assert.equal(result.ok, false);
    assert.deepEqual(db, customerDb());
  }
});

test('a non-numeric settlement is rejected without mutation', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'invalid');

  assert.equal(result.ok, false);
  assert.deepEqual(db, customerDb());
});

test('date-picker bounds and settlement payloads follow the corrected contract', async t => {
  await t.test('date bounds are inclusive across a year boundary', () => {
    assert.deepEqual(orderIds({ from: '2021-12-28', to: '2022-01-30' }), [2, 3]);
    assert.deepEqual(orderIds({ from: '2022-01-30', to: '2022-01-30' }), [2]);
    assert.deepEqual(orderIds({ from: '2022-01-30', to: '2022-03-15' }), [1, 2]);
  });

  await t.test('a JSON string payment is recorded as a number', () => {
    const db = customerDb();
    const amount = JSON.parse('{"amount":"500"}').amount;
    const result = ledger.recordSettlement(db, 1, amount);

    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(db.settlements[0].amount, 500);
  });

  await t.test('non-finite values and non-numeric types leave the ledger untouched', () => {
    for (const amount of ['invalid', 'Infinity', Infinity, NaN, true, [500], {}, '  ']) {
      const db = customerDb();
      assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
      assert.deepEqual(db, customerDb());
    }
  });

  await t.test('fiscal year still accepts both date formats', () => {
    assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
    assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
  });
});