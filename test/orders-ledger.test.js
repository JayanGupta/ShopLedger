const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function history(filters) {
  const db = { orders: [
    { id: 1008, date: '15/03/2022' },
    { id: 1004, date: '30/01/2022' },
    { id: 1001, date: '28/12/2021' }
  ] };
  return orders.list(db, filters).map(order => order.id);
}

test('History sorts newest first across years', () => {
  assert.deepEqual(history(), [1008, 1004, 1001]);
});

test('Picker bounds include the start and end dates', () => {
  assert.deepEqual(history({ from: '2022-03-15' }), [1008]);
  assert.deepEqual(history({ to: '2022-01-30' }), [1004, 1001]);
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [1008, 1004]);
});

test('Date normalization accepts picker and stored dates', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01 }],
    nextSettlementId: 505, settlements: []
  };
}

test('Numeric repayment posts 500 and leaves 732.01 due', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('String repayment adds 500 to total settled', () => {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('Zero and negative repayments leave the account untouched', () => {
  for (const amount of [0, -1]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('Nonnumeric payment leaves the balance and settlements intact', () => {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, account());
});

test('History keeps equal-day orders stable inside inclusive bounds', () => {
  const db = { orders: [
    { id: 1, date: '31/12/2021' }, { id: 2, date: '01/01/2022' },
    { id: 3, date: '01/01/2022' }, { id: 4, date: '02/01/2022' }
  ] };
  const result = orders.list(db, { from: '2021-12-31', to: '2022-01-01' });
  assert.deepEqual(result.map(order => order.id), [2, 3, 1]);
});

test('Numeric text posts to a numeric ledger balance', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500.00');
  assert.equal(result.ok, true);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.settlement.amount, 500);
});

test('Malformed and nonfinite repayments leave every record intact', () => {
  for (const amount of ['abc', '', '  ', NaN, Infinity, 'Infinity', true, [500], {}]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});
