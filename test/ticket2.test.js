const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

test('orders are sorted newest first by calendar date', () => {
  const db = { orders: [{ id: 1004, date: '30/01/2022' }, { id: 1001, date: '28/12/2021' }, { id: 1008, date: '15/03/2022' }] };
  assert.deepEqual(orders.list(db).map(order => order.id), [1008, 1004, 1001]);
});

test('date filters compare calendar dates for DD/MM/YYYY and YYYY-MM-DD inputs', () => {
  const db = { orders: [{ id: 1, date: '28/12/2021' }, { id: 2, date: '05/01/2022' }, { id: 3, date: '30/01/2022' }, { id: 4, date: '15/03/2022' }] };
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-01-31' }).map(order => order.id), [3, 2]);
});

test('settlement string amount is converted before updating customer totals', () => {
  const db = { nextSettlementId: 501, customers: [{ id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }], settlements: [] };
  const result = ledger.recordSettlement(db, '1', '500', 'cash', 'counter');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
