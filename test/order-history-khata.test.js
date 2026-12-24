'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const sampleOrders = [
  { id: 1004, date: '30/01/2022' },
  { id: 1001, date: '28/12/2021' },
  { id: 1008, date: '15/03/2022' },
  { id: 1007, date: '04/03/2022' }
];

test('Order history sorts by actual date descending', () => {
  assert.deepEqual(orders.list({ orders: sampleOrders }).map(o => o.id), [1008, 1007, 1004, 1001]);
});

test('Date filters include both boundaries across months and years', () => {
  const result = orders.list({ orders: sampleOrders }, { from: '2021-12-28', to: '2022-01-30' });
  assert.deepEqual(result.map(o => o.id), [1004, 1001]);
  assert.equal(dates.normalizeDateKey('30/01/2022'), dates.normalizeDateKey('2022-01-30'));
});

test('Khata settlement adds numeric strings as money', () => {
  const db = { customers: [{ id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }], nextSettlementId: 1 };
  const result = ledger.recordSettlement(db, 1, '500', 'upi');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('Invalid settlements leave the ledger unchanged', () => {
  for (const amount of ['abc', Infinity, -1, 0, null]) {
    const db = { customers: [{ id: 1, totalSettled: 1200 }], nextSettlementId: 1 };
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.nextSettlementId, 1);
  }
});

test('Fiscal year uses the April boundary for both date formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('Invalid dates do not match a date range', () => {
  assert.equal(dates.normalizeDateKey('31/02/2022'), '');
  assert.deepEqual(orders.list({ orders: sampleOrders }, { from: '2022-02-30' }), []);
});
