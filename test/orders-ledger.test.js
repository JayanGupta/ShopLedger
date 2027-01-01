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
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.deepEqual(ids(orders.list(history)), [2, 3, 1]);
  assert.deepEqual(ids(orders.list(history, { from: '2021-12-28', to: '2022-03-15' })), []);
});
test('CURRENT BEHAVIOUR: numeric and string settlements', () => {
  assert.equal(ledger.recordSettlement(accounts(), 1, 500).customer.balance, 732.01);
  assert.equal(ledger.recordSettlement(accounts(), 1, '500').customer.totalSettled, '1200500');
});
test('CURRENT BEHAVIOUR: invalid amounts', () => {
  for (const n of [0, -1]) assert.equal(ledger.recordSettlement(accounts(), 1, n).ok, false);
  assert.equal(ledger.recordSettlement(accounts(), 1, 'bad').ok, true);
});
