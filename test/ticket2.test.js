'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

test('regression: order history is newest first across DD/MM/YYYY dates', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };
  assert.deepEqual(orders.list(db).map(order => order.id), [1008, 1004, 1001]);
});

test('regression: date-range filters select calendar dates correctly', () => {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-02-15' }).map(order => order.id), [1004]);
});

test('regression: numeric settlement adds to settled total and reduces balance', () => {
  const customer = { id: 'C-1', name: 'Meera Joshi', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 };
  const db = { customers: [customer], nextSettlementId: 1, settlements: [] };
  const result = ledger.recordSettlement(db, 'C-1', '500', 'upi', 'Part payment');
  assert.equal(result.ok, true);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});
