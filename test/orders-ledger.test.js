const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function history(filters) {
  const db = { orders: ['15/03/2022', '30/01/2022', '28/12/2021']
    .map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

test('newest orders first', () => {
  assert.deepEqual(history(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('inclusive picker bounds', () => {
  const from = '2022-01-30';
  const to = '2022-03-15';
  assert.deepEqual(history({ from }), ['15/03/2022', '30/01/2022']);
  assert.deepEqual(history({ to }), ['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepEqual(history({ from, to }), ['15/03/2022', '30/01/2022']);
});

test('normalizeDateKey formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    nextSettlementId: 10,
    settlements: []
  };
}

function checkPayment(amount, settled, balance, entryAmount) {
  const db = account();
  const result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, settled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements[0].amount, entryAmount);
  assert.equal(db.nextSettlementId, 11);
}

test('numeric payment', () => {
  checkPayment(500, 1700, 732.01, 500);
});

test('numeric string payment', () => {
  checkPayment('500', 1700, 732.01, 500);
});

test('nonnumeric payment returns a validation error', () => {
  const result = ledger.recordSettlement(account(), 1, 'abc');
  assert.equal(result.ok, false);
  assert.ok(result.error);
});

test('zero and negative payments', () => {
  for (const amount of [0, -1]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('cross-year range includes both endpoints newest first', () => {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }),
    ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('string and numeric payments produce identical accounts', () => {
  const a = account();
  const b = account();
  ledger.recordSettlement(a, 1, '500');
  ledger.recordSettlement(b, 1, 500);
  assert.deepEqual(a.customers, b.customers);
});

test('invalid inputs leave the account unchanged', () => {
  for (const amount of ['abc', 'Infinity', Infinity, NaN, true, [500], {}, null, ' ', '0.001', 1e308]) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});
