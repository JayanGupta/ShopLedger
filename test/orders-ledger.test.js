const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

function makeDb() {
  return {
    orders: [
      { id: 1001, date: '28/12/2021' },
      { id: 1004, date: '30/01/2022' },
      { id: 1008, date: '15/03/2022' }
    ],
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01,
      creditLimit: 5000
    }],
    settlements: [],
    nextSettlementId: 505
  };
}

test('orders sort newest first and date filters use calendar order', () => {
  const db = makeDb();
  assert.deepEqual(orders.list(db, {}).map((order) => order.id), [1008, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }).map((order) => order.id), [1008, 1004]);
  assert.deepEqual(orders.list(db, { to: '2022-01-31' }).map((order) => order.id), [1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-01-31' }).map((order) => order.id), [1004]);
});

test('date keys normalize database dates and date-picker dates to sortable ISO keys', () => {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('31/02/2022'), '');
});

test('numeric and string settlement amounts update Meera’s balance numerically', () => {
  for (const amount of [500, '500']) {
    const db = makeDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'test settlement');
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(result.settlement.amount, 500);
  }
});

test('zero, negative, and non-numeric settlement amounts are rejected without changing totals', () => {
  for (const amount of [0, -1, 'not-a-number']) {
    const db = makeDb();
    const result = ledger.recordSettlement(db, 1, amount, 'upi', 'invalid settlement');
    assert.equal(result.ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});
