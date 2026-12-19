const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function history(filters) {
  const db = { orders: [
    { id: 1, date: '28/12/2021' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '02/02/2022' },
    { id: 4, date: '15/03/2022' }
  ] };
  return orders.list(db, filters).map(order => order.id);
}

test('history is newest first across months and years', () => {
  assert.deepEqual(history(), [4, 3, 2, 1]);
});

test('from includes the start date and later months', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [4, 3, 2]);
});

test('to includes the end date and earlier months', () => {
  assert.deepEqual(history({ to: '2022-02-02' }), [3, 2, 1]);
});

test('cross-month range includes both endpoints', () => {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-02-02' }), [3, 2]);
});

test('normalizeDateKey returns year-first keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
});

function account() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 1000, totalBilled: 1432.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('numeric 500 leaves Meera owing 732.01', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('string 500 leaves Meera owing 732.01', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

for (const amount of [0, -500]) {
  test('rejects ' + amount + ' without mutation', () => {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
}

test('rejects nonnumeric text without mutation', () => {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, account());
});

test('history includes both endpoints across New Year, newest first', () => {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-02-02' }), [3, 2, 1]);
});

test('fiscal year still changes on 1 April for both date formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('successive payments add numerically and leave Meera owing 732.01', () => {
  const db = account();
  for (const amount of ['499.90', 0.10]) {
    assert.equal(ledger.recordSettlement(db, '1', amount).ok, true);
  }
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.deepEqual(db.settlements.map(entry => entry.amount), [0.1, 499.9]);
});

test('invalid payments leave the account untouched', () => {
  for (const amount of [true, [500], {}, null, '', '  ', '0', '-1', '500abc', 'Infinity',
    Infinity, NaN, '0.001', 1.234, Number.MAX_VALUE]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, account());
  }
});
