const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

const orderDb = {
  orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ]
};

function customerDb() {
  return {
    customers: [{
      id: 1,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 1
  };
}

test('ORDER HISTORY: default order sorts by calendar date', () => {
  assert.deepEqual(orders.list(orderDb).map((order) => order.id), [1, 2, 3]);
});

test('ORDER HISTORY: January-to-February ISO range returns only the January order', () => {
  const filters = { from: '2022-01-01', to: '2022-02-28' };
  assert.deepEqual(orders.list(orderDb, filters).map((order) => order.id), [2]);
});

test('DATE KEYS: stored and picker dates normalize to ISO', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '2022-01-30');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces the balance to 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 500);

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('KHATA: string settlement adds to totalSettled numerically', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.deepEqual(db.settlements, [result.settlement]);
});

for (const amount of [0, -500]) {
  test('CURRENT BEHAVIOUR: rejects settlement amount ' + amount, () => {
    const db = customerDb();
    assert.deepEqual(ledger.recordSettlement(db, 1, amount), {
      ok: false,
      error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, customerDb());
  });
}

test('KHATA: non-numeric string settlement is rejected', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, 'invalid');

  assert.deepEqual(result, {
    ok: false,
    error: 'Settlement amount must be greater than zero'
  });
  assert.deepEqual(db, customerDb());
});

test('order history sorts newest first across months and years', () => {
  assert.deepEqual(orders.list(orderDb).map((order) => order.id), [1, 2, 3]);
});

test('ISO date filters include both stored-date boundaries', () => {
  const filters = { from: '2021-12-28', to: '2022-01-30' };
  assert.deepEqual(orders.list(orderDb, filters).map((order) => order.id), [2, 3]);
  const janToFeb = { from: '2022-01-01', to: '2022-02-28' };
  assert.deepEqual(orders.list(orderDb, janToFeb).map((order) => order.id), [2]);
});

test('numeric string settlement leaves Meera owing 732.01', () => {
  const db = customerDb();
  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('invalid settlement amounts leave the ledger unchanged', () => {
  for (const amount of ['invalid', ' ', Infinity, 'Infinity', true, [500]]) {
    const db = customerDb();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, customerDb());
  }
});

test('fiscal year resolves for stored and picker date formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('settlement adds numerically to a stored string total', () => {
  const db = customerDb();
  db.customers[0].totalSettled = '1200';

  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('settlement rejects a non-numeric stored total without changing the ledger', () => {
  const db = customerDb();
  db.customers[0].totalSettled = '1200invalid';
  const before = structuredClone(db);

  assert.equal(ledger.recordSettlement(db, 1, 500).ok, false);
  assert.deepEqual(db, before);
});
