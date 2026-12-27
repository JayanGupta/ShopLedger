const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

function history(filters) {
  const db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };
  return orders.list(db, filters).map(order => order.id);
}

function account() {
  return { customers: [{ id: 1, openingBalance: 450, totalBilled: 1982.01,
    totalSettled: 1200, balance: 1232.01 }], nextSettlementId: 501, settlements: [] };
}

test('History includes both boundaries across a year change, newest first', () => {
  assert.deepEqual(history({ from: '2021-12-28', to: '30/01/2022' }), [1004, 1001]);
  assert.deepEqual(history({ from: '2022-03-04' }), [1008, 1007]);
  assert.deepEqual(history({ to: '2021-12-28' }), [1001]);
});

test('Text and numeric payments accumulate in rupees and paise', () => {
  const db = account();
  ledger.recordSettlement(db, 1, '500.01');
  ledger.recordSettlement(db, 1, 0.10);
  assert.equal(db.customers[0].totalSettled, 1700.11);
  assert.equal(db.customers[0].balance, 731.90);
  assert.deepEqual(db.settlements.map(s => s.amount), [0.10, 500.01]);
});

test('Invalid payments leave the customer, counter and settlements unchanged', () => {
  for (const amount of ['bad', '', 'Infinity', Infinity, 1e100, 0.001, 0, -1, true, [500]]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('Same-day orders use descending IDs without reordering stored records', () => {
  const db = { orders: [{ id: 1, date: '04/03/2022' }, { id: 2, date: '2022-03-04' }] };
  assert.deepEqual(orders.list(db).map(o => o.id), [2, 1]);
  assert.equal(db.orders[0].id, 1);
});

test('History lists March before January and the previous December', () => {
  assert.deepEqual(history(), [1008, 1007, 1004, 1001]);
});

test('January filter excludes December and March', () => {
  assert.deepEqual(history({ from: '2022-01-01', to: '2022-01-31' }), [1004]);
});

test('A ₹500 form payment reduces Meera’s balance to ₹732.01', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});
