const assert = require('node:assert/strict');
const test = require('node:test');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

const orderDb = {
  orders: [
    { id: 1, date: '28/12/2021' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '15/03/2022' }
  ]
};

function settlementDb() {
  return {
    customers: [
      { id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }
    ],
    settlements: [],
    nextSettlementId: 501
  };
}

test('default order history sorts by date, newest first', () => {
  assert.deepEqual(orders.list(orderDb).map((order) => order.id), [3, 2, 1]);
});

test('date-picker bounds compare full dates and include endpoints', () => {
  assert.deepEqual(orders.list(orderDb, { from: '2022-01-30' }).map((order) => order.id), [3, 2]);
  assert.deepEqual(orders.list(orderDb, { to: '2022-01-30' }).map((order) => order.id), [2, 1]);
  assert.deepEqual(orders.list(orderDb, { from: '2022-01-30', to: '2022-03-15' }).map((order) => order.id), [3, 2]);
});

test('CURRENT BEHAVIOUR: date normalization returns DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces Meera’s balance', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
});

test('string settlement adds numerically to the settled total', () => {
  const result = ledger.recordSettlement(settlementDb(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements leave the ledger unchanged', () => {
  for (const amount of [0, -500]) {
    const db = settlementDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, settlementDb());
  }
});

test('non-numeric settlement leaves the ledger unchanged', () => {
  const db = settlementDb();
  assert.equal(ledger.recordSettlement(db, 1, 'invalid').ok, false);
  assert.deepEqual(db, settlementDb());
});

test('date filters include both endpoints across months and sort newest first', () => {
  const result = orders.list(orderDb, { from: '2021-12-28', to: '2022-03-15' });
  assert.deepEqual(result.map((order) => order.id), [3, 2, 1]);
  assert.deepEqual(orderDb.orders.map((order) => order.id), [1, 2, 3]);
});

test('a JSON string payment produces a numeric balance and rejects invalid follow-ups', () => {
  const db = settlementDb();
  const result = ledger.recordSettlement(db, 1, JSON.parse('{"amount":"500"}').amount);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  for (const amount of ['invalid', '', null, true, [500], Infinity, NaN]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  }
  assert.deepEqual(db.settlements, [result.settlement]);
  assert.equal(db.nextSettlementId, 502);
  assert.equal(db.customers[0].balance, 732.01);
});
