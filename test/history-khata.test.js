const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

const history = { orders: [
  { id: 1001, date: '28/12/2021' },
  { id: 1002, date: '01/01/2022' },
  { id: 1003, date: '31/01/2022' },
  { id: 1004, date: '30/01/2022' },
  { id: 1008, date: '15/03/2022' }
] };

test('Order history sorts newest first across years', () => {
  assert.deepEqual(orders.list(history).map(o => o.id), [1008, 1003, 1004, 1002, 1001]);
});

test('January includes both endpoints and excludes other months', () => {
  const filters = { from: '2022-01-01', to: '2022-01-31' };
  assert.deepEqual(orders.list(history, filters).map(o => o.id), [1003, 1004, 1002]);
});

test('Khata adds a string payment numerically and preserves paise', () => {
  const customer = { id: 1, openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 };
  const db = { customers: [customer], nextSettlementId: 1 };
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.settlement.amount, 500);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
});

test('Invalid payments leave the account and settlement counter unchanged', () => {
  for (const amount of ['abc', 'Infinity', '', 0, -1, true, [500]]) {
    const db = { customers: [{ id: 1, totalSettled: 100 }], nextSettlementId: 1 };
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, { customers: [{ id: 1, totalSettled: 100 }], nextSettlementId: 1 });
  }
});
