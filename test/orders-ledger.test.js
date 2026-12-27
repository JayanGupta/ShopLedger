const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderFixture() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function ledgerFixture() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: orders sort chronologically', () => {
  assert.deepEqual(orders.list(orderFixture()).map(o => o.id), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker range includes only January', () => {
  const result = orders.list(orderFixture(), { from: '2022-01-01', to: '2022-01-31' });
  assert.deepEqual(result.map(o => o.id), [2]);
});

test('CURRENT BEHAVIOUR: date picker bounds normalize to DD/MM/YYYY', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey('30/01/2022'), '30/01/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement updates balance', () => {
  const db = ledgerFixture();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement adds numerically', () => {
  const db = ledgerFixture();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -500]) {
    const db = ledgerFixture();
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.equal(db.settlements.length, 0);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', () => {
  const db = ledgerFixture();
  const result = ledger.recordSettlement(db, 1, 'abc');
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
});

test('Order history uses chronological dates and inclusive picker bounds', () => {
  assert.deepEqual(orders.list(orderFixture()).map(o => o.id), [1, 2, 3]);
  const january = orders.list(orderFixture(), { from: '2022-01-01', to: '2022-01-31' });
  assert.deepEqual(january.map(o => o.id), [2]);
  const range = orders.list(orderFixture(), { from: '2021-12-28', to: '2022-03-15' });
  assert.deepEqual(range.map(o => o.id), [1, 2, 3]);
});

test('String settlements are numeric and invalid amounts leave the ledger unchanged', () => {
  const db = ledgerFixture();
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  for (const amount of [0, -500, 'abc', NaN, Infinity, null, true, '']) {
    const before = JSON.stringify(db);
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.equal(JSON.stringify(db), before);
  }
});
