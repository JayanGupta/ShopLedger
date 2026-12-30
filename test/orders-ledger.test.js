const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    { id: 3, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 1, date: '28/12/2021' }
  ] };
}

function ledgerDb() {
  return {
    nextSettlementId: 501,
    customers: [{
      id: 1, name: 'Meera', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
    }],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: list sorts dates chronologically newest first', () => {
  assert.deepStrictEqual(orders.list(orderDb()).map(o => o.id), [3, 2, 1]);
});

test('CURRENT BEHAVIOUR: date-picker range uses chronological dates', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-28' });
  assert.deepStrictEqual(result.map(o => o.id), [2]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns sortable ISO keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '2022-01-30');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey('not a date'), 'not a date');
});

test('CURRENT BEHAVIOUR: numeric settlement updates balance', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: string settlement is added numerically', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', () => {
  for (const amount of [0, -1]) {
    const db = ledgerDb();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false);
    assert.deepStrictEqual(db, before);
  }
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected without mutation', () => {
  const db = ledgerDb();
  const before = structuredClone(db);
  const result = ledger.recordSettlement(db, 1, 'oops');
  assert.equal(result.ok, false);
  assert.deepStrictEqual(db, before);
});

test('Order history sorts by chronological date, newest first', () => {
  assert.deepStrictEqual(orders.list(orderDb()).map(o => o.id), [3, 2, 1]);
});

test('Date-picker filters include only orders within the inclusive range', () => {
  const result = orders.list(orderDb(), { from: '2022-01-01', to: '2022-02-28' });
  assert.deepStrictEqual(result.map(o => o.id), [2]);
  assert.deepStrictEqual(orders.list(orderDb(), { from: '2022-01-30', to: '2022-01-30' }).map(o => o.id), [2]);
});

test('String settlement is added numerically to the customer ledger', () => {
  const db = ledgerDb();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('Invalid settlement amounts are rejected without mutation', () => {
  for (const amount of [0, -1, 'oops', '', ' ', null, Infinity, NaN]) {
    const db = ledgerDb();
    const before = structuredClone(db);
    const result = ledger.recordSettlement(db, 1, amount);
    assert.equal(result.ok, false, String(amount));
    assert.deepStrictEqual(db, before);
  }
});

test('Fiscal year remains correct for both date formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});
