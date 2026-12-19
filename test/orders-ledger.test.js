const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const history = { orders: [
  { id: 1008, date: '15/03/2022' },
  { id: 1004, date: '30/01/2022' },
  { id: 1001, date: '28/12/2021' }
] };

function ids(filters) {
  return orders.list(history, filters).map(order => order.id);
}

test('history order', () => {
  assert.deepEqual(ids(), [1008, 1004, 1001]);
});

test('date picker range', () => {
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-03-15' }), [1008, 1004]);
});

test('date key formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return { nextSettlementId: 501, settlements: [], customers: [
    { id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }
  ] };
}

function checkSettlement(input, total, balance) {
  const db = account();
  const result = ledger.recordSettlement(db, 1, input);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, total);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements[0].amount, 500);
}

test('numeric repayment', () => checkSettlement(500, 1700, 732.01));
test('text repayment', () => checkSettlement('500', 1700, 732.01));

function assertRejected(input) {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, input).ok, false);
  assert.deepEqual(db, account());
}

test('nonpositive repayment', () => {
  assertRejected(0);
  assertRejected(-1);
});

test('nonnumeric repayment', () => assertRejected('oops'));

test('chronological inclusive bounds', () => {
  assert.deepEqual(ids({ from: '2022-01-30' }), [1008, 1004]);
  assert.deepEqual(ids({ to: '2022-01-30' }), [1004, 1001]);
  assert.deepEqual(ids({ from: '2022-01-30', to: '2022-01-30' }), [1004]);
});

test('settlement validates before mutation', () => {
  for (const value of [true, [500], {}, 'NaN', 'Infinity', '   ']) assertRejected(value);
  checkSettlement('500', 1700, 732.01);
});
