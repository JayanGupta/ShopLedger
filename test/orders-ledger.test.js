const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const mixedDateDb = {
  orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' }
  ]
};

test('CURRENT BEHAVIOUR: orders list by real date newest first', () => {
  assert.deepEqual(orders.list(mixedDateDb).map((order) => order.id), [1008, 1004, 1001]);
});

test('CURRENT BEHAVIOUR: orders list applies inclusive YYYY-MM-DD date bounds', () => {
  assert.deepEqual(
    orders.list(mixedDateDb, { from: '2022-01-01', to: '2022-01-31' }).map((order) => order.id),
    [1004]
  );
  assert.deepEqual(
    orders.list(mixedDateDb, { from: '2022-01-01' }).map((order) => order.id),
    [1008, 1004]
  );
  assert.deepEqual(
    orders.list(mixedDateDb, { to: '2022-01-31' }).map((order) => order.id),
    [1004, 1001]
  );
});

test('CURRENT BEHAVIOUR: normalizeDateKey produces validated sortable dates', () => {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('29/02/2020'), '2020-02-29');
  assert.equal(dates.normalizeDateKey('29/02/2021'), '');
  assert.equal(dates.normalizeDateKey('not a date'), '');
});

function customerDb() {
  return {
    customers: [{
      id: 7,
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

for (const amount of [500, '500']) {
  test(`CURRENT BEHAVIOUR: settlement amount ${typeof amount} updates Meera's Khata numerically`, () => {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 7, amount);

    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
    assert.equal(typeof result.settlement.amount, 'number');
  });
}

for (const amount of [0, -500, 'not-a-number']) {
  test(`CURRENT BEHAVIOUR: invalid settlement amount ${JSON.stringify(amount)} is rejected`, () => {
    const db = customerDb();
    const result = ledger.recordSettlement(db, 7, amount);

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.deepEqual(db.settlements, []);
  });
}

test('CORRECT BEHAVIOUR: orders sort and filter by chronological date', () => {
  assert.deepEqual(orders.list(mixedDateDb).map((order) => order.id), [1008, 1004, 1001]);
  assert.deepEqual(
    orders.list(mixedDateDb, { from: '2022-01-01', to: '2022-03-15' }).map((order) => order.id),
    [1008, 1004]
  );
});

test('CORRECT BEHAVIOUR: JSON string settlement preserves Meera’s numeric balance', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 7, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
