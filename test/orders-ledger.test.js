const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

const history = { orders: [
  { id: 1001, date: '28/12/2021' }, { id: 1004, date: '30/01/2022' },
  { id: 1008, date: '15/03/2022' }
] };
const ids = filters => orders.list(history, filters).map(order => order.id);
function account() {
  return { customers: [{ id: 1, openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [], nextSettlementId: 1 };
}

test('mixed dates sort newest first and date-picker bounds are inclusive', () => {
  assert.deepEqual(ids({}), [1008, 1004, 1001]);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-03-15' }), [1008, 1004]);
  assert.equal(dates.normalizeDateKey('30/01/2022'), '2022-01-30');
});

test('numeric settlement of 500 leaves 732.01 outstanding', () => {
  const result = ledger.recordSettlement(account(), 1, 500);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('a string payment updates the ledger numerically', () => {
  const result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('invalid payments leave the account, entries and next ID unchanged', () => {
  for (const value of ['oops', '', ' ', NaN, Infinity, true, {}, [500]]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, value).ok, false);
    assert.deepEqual(db, account());
  }
});

test('zero and negative amounts are rejected', () => {
  for (const amount of [0, -1]) assert.equal(ledger.recordSettlement(account(), 1, amount).ok, false);
});

test('the fiscal year starts in April for both date formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});
