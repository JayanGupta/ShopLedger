const { test } = require('node:test');
const assert = require('node:assert/strict');

const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function ordersDb() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function meeraDb() {
  return {
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    nextSettlementId: 1,
    settlements: []
  };
}

test('FIXED BEHAVIOUR: orders.list sorts DD/MM/YYYY dates newest first', () => {
  assert.deepStrictEqual(
    orders.list(ordersDb()).map((order) => order.id),
    [1, 2, 3]
  );
});

test('FIXED BEHAVIOUR: orders.list applies YYYY-MM-DD filters to DD/MM/YYYY dates', () => {
  const db = ordersDb();

  assert.deepStrictEqual(
    orders.list(db, { from: '2022-01-01' }).map((order) => order.id),
    [1, 2]
  );
  assert.deepStrictEqual(
    orders.list(db, { to: '2022-01-31' }).map((order) => order.id),
    [2, 3]
  );
  assert.deepStrictEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-02-01' }).map((order) => order.id),
    [2]
  );
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts YYYY-MM-DD to DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '15/03/2022');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('bad-date'), 'bad-date');
  assert.equal(dates.normalizeDateKey(null), '');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement treats numeric amounts correctly', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, 500, 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('FIXED BEHAVIOUR: ledger.recordSettlement converts string amounts before arithmetic', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement rejects zero and negative amounts', () => {
  for (const amount of [0, -10]) {
    const db = meeraDb();
    const result = ledger.recordSettlement(db, 7, amount, 'upi', '');

    assert.equal(result.ok, false);
    assert.equal(result.error, 'Settlement amount must be greater than zero');
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.deepStrictEqual(db.settlements, []);
  }
});

test('FIXED BEHAVIOUR: ledger.recordSettlement rejects non-numeric text', () => {
  const db = meeraDb();
  const result = ledger.recordSettlement(db, 7, 'abc', 'upi', '');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Settlement amount must be greater than zero');
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.deepStrictEqual(db.settlements, []);
});

test('FIXED BEHAVIOUR: orders sort and filter by real dates and settlements use numeric amounts', () => {
  const db = ordersDb();

  assert.deepStrictEqual(
    orders.list(db).map((order) => order.id),
    [1, 2, 3]
  );
  assert.deepStrictEqual(
    orders.list(db, { from: '2022-01-01', to: '2022-01-31' }).map((order) => order.id),
    [2]
  );

  const meera = meeraDb();
  const result = ledger.recordSettlement(meera, 7, '500', 'upi', '');

  assert.equal(result.ok, true);
  assert.equal(meera.customers[0].totalSettled, 1700);
  assert.equal(meera.customers[0].balance, 732.01);
});
