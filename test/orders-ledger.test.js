const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const dec = '28/12/2021';
const jan = '30/01/2022';
const mar = '15/03/2022';

function history(filters) {
  const db = { orders: [jan, mar, dec].map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

test('history sorts newest first across months and years', () => {
  assert.deepEqual(history(), [mar, jan, dec]);
});

test('from January 30 includes January 30 and March', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [mar, jan]);
});

test('to January 30 includes January 30 and December', () => {
  assert.deepEqual(history({ to: '2022-01-30' }), [jan, dec]);
});

test('January 30 through March 15 excludes December', () => {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [mar, jan]);
});

test('both date formats produce year-first keys', () => {
  assert.equal(dates.normalizeDateKey(mar), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
});

test('fiscal year changes on April 1', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

function account() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 10
  };
}

test('numeric 500 leaves 732.01 outstanding', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('string 500 increases the numeric settled total by 500', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

for (const amount of [0, -500]) {
  test(`rejects ${amount} without changing the account`, () => {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
}

test('non-numeric text is rejected without changing the account', () => {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, 'oops').ok, false);
  assert.deepEqual(db, account());
});

test('date range includes its endpoints and preserves same-day order', () => {
  const db = { orders: [
    { id: 1, date: jan }, { id: 2, date: mar },
    { id: 3, date: dec }, { id: 4, date: mar }
  ] };
  const result = orders.list(db, { from: '2022-01-30', to: '2022-03-15' });
  assert.deepEqual(result.map(order => order.id), [2, 4, 1]);
});

test('numeric and string payments produce identical ledger records', () => {
  const numeric = account();
  const text = account();
  assert.equal(ledger.recordSettlement(numeric, 1, 500).ok, true);
  assert.equal(ledger.recordSettlement(text, 1, '500').ok, true);
  assert.equal(text.customers[0].balance, 732.01);
  assert.deepEqual(text.customers, numeric.customers);
  assert.equal(text.settlements[0].amount, 500);
  assert.equal(text.nextSettlementId, 11);
});

test('invalid payments leave the customer, entries and next ID untouched', () => {
  for (const amount of ['500abc', ' ', 'Infinity', NaN, Infinity, true, [500], null, '1e308']) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, account());
  }
});
