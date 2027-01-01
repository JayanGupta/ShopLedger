const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const history = { orders: [
  { id: 1, date: '15/03/2022' },
  { id: 2, date: '30/01/2022' },
  { id: 3, date: '28/12/2021' }
] };
const ids = list => list.map(order => order.id);
const accounts = () => ({
  customers: [{ id: 1, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
  nextSettlementId: 1
});

test('CURRENT BEHAVIOUR: date normalization and history', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.deepEqual(ids(orders.list(history)), [1, 2, 3]);
  assert.deepEqual(ids(orders.list(history, { from: '2021-12-28', to: '2022-03-15' })), [1, 2, 3]);
});
test('CURRENT BEHAVIOUR: numeric and string settlements', () => {
  assert.equal(ledger.recordSettlement(accounts(), 1, 500).customer.balance, 732.01);
  assert.equal(ledger.recordSettlement(accounts(), 1, '500').customer.totalSettled, 1700);
});
test('CURRENT BEHAVIOUR: invalid amounts', () => {
  for (const n of [0, -1]) assert.equal(ledger.recordSettlement(accounts(), 1, n).ok, false);
  assert.equal(ledger.recordSettlement(accounts(), 1, 'bad').ok, false);
});
test('history preserves fiscal-year boundaries and sorts equal dates stably', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
  const ordersOnSameDay = { orders: [{ id: 4, date: '01/02/2022' }, { id: 5, date: '01/02/2022' }] };
  assert.deepEqual(ids(orders.list(ordersOnSameDay)), [4, 5]);
});
test('invalid settlement leaves customer and ledger untouched', () => {
  for (const amount of ['bad', Infinity, false, [], 0, -500]) {
    const db = accounts();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, accounts());
  }
});

test('date picker applies each inclusive bound independently', () => {
  assert.equal(dates.normalizeDateKey('30/01/2022'), '2022-01-30');
  assert.deepEqual(ids(orders.list(history, { from: '2022-01-30' })), [1, 2]);
  assert.deepEqual(ids(orders.list(history, { to: '2022-01-30' })), [2, 3]);
  assert.deepEqual(ids(orders.list(history, { from: '2022-01-30', to: '2022-01-30' })), [2]);
});

test('form settlements post the same amount to the account and payment record', () => {
  const db = accounts();
  const { customer, settlement } = ledger.recordSettlement(db, 1, '500');
  assert.equal(customer.balance, 732.01);
  assert.equal(settlement.amount, 500);
  assert.equal(ledger.recordSettlement(db, 1, '0.29').customer.balance, 731.72);
});

test('reject payments smaller than a paisa or with excess decimal places', () => {
  for (const amount of ['0.001', 1.005]) {
    const db = accounts();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, accounts());
  }
});
