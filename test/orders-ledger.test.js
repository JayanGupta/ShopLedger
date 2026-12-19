const test = require('node:test');
const assert = require('node:assert/strict');
const seed = require('../data/db.json');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');
const dates = require('../lib/dates');

test('history is newest first across years', () => {
  assert.deepEqual(orders.list(seed).map(o => o.id), [1008,1007,1006,1005,1004,1003,1002,1001]);
});

test('date bounds are inclusive and work with either format', () => {
  const ids = filters => orders.list(seed, filters).map(o => o.id);
  assert.deepEqual(ids({ from: '2022-01-05', to: '30/01/2022' }), [1004,1003,1002]);
  assert.deepEqual(ids({ from: '2022-03-04' }), [1008,1007]);
  assert.deepEqual(ids({ to: '2021-12-28' }), [1001]);
  assert.equal(dates.getFiscalYear('2023-04-01'), 'FY23-24');
  assert.equal(dates.getFiscalYear('31/03/2023'), 'FY22-23');
});

test('string and numeric payments update Meera’s balance in paise', () => {
  const db = structuredClone(seed);
  const result = ledger.recordSettlement(db, '1', '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  ledger.recordSettlement(db, 1, 0.01);
  assert.equal(ledger.listCustomers(db).find(c => c.id === 1).balance, 732);
});

test('invalid settlements leave accounts and history intact', () => {
  const db = structuredClone(seed);
  for (const value of ['', 'abc', '12abc', -1, 0, Infinity, true, [500], null]) {
    assert.equal(ledger.recordSettlement(db, 1, value).ok, false);
  }
  assert.deepEqual(db, seed);
});
