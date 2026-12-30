'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function orderDb(orderDates) {
  return { orders: orderDates.map((date, index) => ({ id: index + 1, date })) };
}

function customerDb() {
  return {
    nextSettlementId: 501,
    customers: [{ id: 1, name: 'Test Customer', openingBalance: 1, totalBilled: 10, totalSettled: 0 }],
    settlements: []
  };
}

test('orders sort chronologically newest-first across DD/MM/YYYY and ISO dates', () => {
  const db = orderDb(['02/01/2024', '31/12/2023', '2024-01-10', '01/02/2024', '01/01/2024']);
  assert.deepStrictEqual(orders.list(db, {}).map(order => order.id), [4, 3, 1, 5, 2]);
});

test('date range accepts ISO start and DD/MM/YYYY end and includes the end date', () => {
  const db = orderDb(['09/02/2024', '10/02/2024', '2024-02-10', '11/02/2024']);
  assert.deepStrictEqual(orders.list(db, { from: '2024-02-10', to: '10/02/2024' }).map(order => order.id), [2, 3]);
});

test('end-date filter includes an ISO timestamp through 23:59:59.999 only', () => {
  const db = orderDb(['2024-02-10T23:59:59.999Z', '2024-02-11T00:00:00.000Z']);
  assert.deepStrictEqual(orders.list(db, { to: '2024-02-10' }).map(order => order.id), [1]);
  assert.equal(dates.toTimestamp('2024-02-10', true), Date.UTC(2024, 1, 10, 23, 59, 59, 999));
});

test('invalid calendar dates do not become comparison keys', () => {
  assert.equal(dates.toTimestamp('31/02/2024', false), null);
  assert.equal(dates.toTimestamp('2024-13-01', true), null);
});

test('numeric-string settlements reduce dues in rounded cents', () => {
  const db = customerDb();
  for (let i = 0; i < 3; i++) {
    const result = ledger.recordSettlement(db, 1, '0.10', 'cash', 'test');
    assert.equal(result.ok, true);
  }
  assert.equal(db.customers[0].totalSettled, 0.3);
  assert.equal(db.customers[0].balance, 10.7);
  assert.deepStrictEqual(db.settlements.map(item => item.amount), [0.1, 0.1, 0.1]);
});

for (const amount of [0, -1, NaN, Infinity, -Infinity, '', '   ', 'nope', null, undefined, true]) {
  test(`invalid settlement amount ${String(amount)} is rejected without mutation`, () => {
    const db = customerDb();
    const before = { settled: db.customers[0].totalSettled, balance: db.customers[0].balance, nextId: db.nextSettlementId };
    const result = ledger.recordSettlement(db, 1, amount, 'cash', 'test');
    assert.equal(result.ok, false);
    assert.deepStrictEqual({ settled: db.customers[0].totalSettled, balance: db.customers[0].balance, nextId: db.nextSettlementId }, before);
    assert.equal(db.settlements.length, 0);
  });
}

test('settlement rejects an unknown customer', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 404, 1, 'cash', 'test');
  assert.equal(result.ok, false);
  assert.equal(result.error, 'Customer not found');
  assert.equal(db.settlements.length, 0);
});
