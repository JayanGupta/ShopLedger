const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const history = { orders: [
  { id: 1004, date: '30/01/2022' },
  { id: 1001, date: '28/12/2021' },
  { id: 1008, date: '15/03/2022' }
] };

test('CURRENT BEHAVIOUR: date keys', () => {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
});

test('CURRENT BEHAVIOUR: order history', () => {
  const ids = filters => orders.list(history, filters).map(o => o.id);
  assert.deepEqual(ids(), [1008, 1004, 1001]);
  assert.deepEqual(ids({ from: '2022-01-30' }), [1008, 1004]);
  assert.deepEqual(ids({ to: '2022-01-30' }), [1004, 1001]);
  assert.deepEqual(ids({ from: '2021-12-28', to: '2022-01-30' }), [1004, 1001]);
});

function account() {
  return { nextSettlementId: 1, settlements: [], customers: [{
    id: 1, name: 'Meera Joshi', openingBalance: 450,
    totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
  }] };
}

for (const amount of [500, '500']) {
  test('CURRENT BEHAVIOUR: settlement ' + typeof amount, () => {
    const db = account();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, true);
    assert.equal(db.customers[0].totalSettled, 1700);
    assert.equal(db.customers[0].balance, 732.01);
    assert.equal(db.settlements[0].amount, 500);
  });
}

test('CURRENT BEHAVIOUR: rejected amounts', () => {
  for (const amount of [0, -1, 'abc']) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('picker range spans months in descending order', () => {
  const rows = orders.list(history, { from: '2022-01-30', to: '2022-03-15' });
  assert.deepEqual(rows.map(o => o.id), [1008, 1004]);
});

test('string payment leaves Meera owing 732.01', () => {
  const db = account();
  ledger.recordSettlement(db, '1', '500');
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
});

test('reject non-numeric JSON types without changing the ledger', () => {
  for (const amount of [true, [500], {}]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});
