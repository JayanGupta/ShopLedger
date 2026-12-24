const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function orderStore() {
  return {
    orders: [
      { id: 1001, date: '28/12/2021' },
      { id: 1004, date: '30/01/2022' },
      { id: 1008, date: '15/03/2022' },
      { id: 1009, date: '15/03/2022' }
    ]
  };
}

test('orders sort chronologically newest first, with newest ID first on ties', () => {
  const db = orderStore();
  assert.deepEqual(orders.list(db).map(o => o.id), [1009, 1008, 1004, 1001]);
  assert.equal(db.orders[0].id, 1001);
});

test('order date ranges are inclusive across months and years', () => {
  const db = orderStore();
  assert.deepEqual(orders.list(db, { from: '2021-12-28', to: '2022-01-30' })
    .map(o => o.id), [1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '01/02/2022', to: '15/03/2022' })
    .map(o => o.id), [1009, 1008]);
  assert.deepEqual(orders.list(db, { from: '2022-02-30' }), []);
});

function ledgerStore() {
  return {
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }],
    nextSettlementId: 1,
    settlements: []
  };
}

test('a string settlement amount is added numerically', () => {
  const db = ledgerStore();
  const result = ledger.recordSettlement(db, 1, '500', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
});

test('invalid settlements leave the ledger unchanged', () => {
  for (const amount of ['', 'abc', -1, 0, Infinity, true, '1.001']) {
    const db = ledgerStore();
    const before = JSON.stringify(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(JSON.stringify(db), before);
  }
});

test('decimal settlements preserve cents', () => {
  const db = ledgerStore();
  const result = ledger.recordSettlement(db, 1, '12.35');
  assert.equal(result.customer.totalSettled, 1212.35);
  assert.equal(result.customer.balance, 1219.66);
});
