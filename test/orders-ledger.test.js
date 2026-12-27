const test = require('node:test');
const assert = require('node:assert/strict');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

const orderHistory = {
  orders: [
    { id: 101, date: '28/12/2021' },
    { id: 103, date: '15/03/2022' },
    { id: 102, date: '30/01/2022' }
  ]
};

function khata() {
  return {
    customers: [{
      id: 1,
      name: 'Meera',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    nextSettlementId: 501,
    settlements: []
  };
}

test('order history sorts newest first across months and years', () => {
  assert.deepEqual(orders.list(orderHistory).map(order => order.id), [103, 102, 101]);
});

test('ISO date filters include the correct calendar dates', () => {
  const from = orders.list(orderHistory, { from: '2022-01-30' });
  const to = orders.list(orderHistory, { to: '2022-03-15' });
  const range = orders.list(orderHistory, { from: '2021-12-28', to: '2022-03-15' });

  assert.deepEqual(from.map(order => order.id), [103, 102]);
  assert.deepEqual(to.map(order => order.id), [103, 102, 101]);
  assert.deepEqual(range.map(order => order.id), [103, 102, 101]);
});

test('normalizeDateKey returns sortable keys for both date formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('numeric settlement of 500 leaves Meera with a balance of 732.01', () => {
  const db = khata();
  const result = ledger.recordSettlement(db, 1, 500);

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.nextSettlementId, 502);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('string settlement of 500 leaves Meera with a balance of 732.01', () => {
  const db = khata();
  const result = ledger.recordSettlement(db, 1, '500');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.nextSettlementId, 502);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('zero and negative settlements are rejected without changing the ledger', () => {
  const db = khata();
  const expected = khata();

  for (const amount of [0, -500]) {
    assert.deepEqual(ledger.recordSettlement(db, 1, amount), {
      ok: false, error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, expected);
  }
});

test('non-numeric settlement is rejected without changing the ledger', () => {
  const db = khata();
  const result = ledger.recordSettlement(db, 1, 'not a number');

  assert.deepEqual(result, { ok: false, error: 'Settlement amount must be greater than zero' });
  assert.deepEqual(db, khata());
});

test('order history filters inclusive calendar bounds and sorts same-day orders newest first', () => {
  const db = { orders: [...orderHistory.orders, { id: 104, date: '15/03/2022' }] };
  const range = orders.list(db, { from: '2022-01-30', to: '2022-03-15' });

  assert.deepEqual(range.map(order => order.id), [104, 103, 102]);
});

test('Khata accepts a numeric string and rejects invalid amounts before updating balances', () => {
  const db = khata();
  const payment = ledger.recordSettlement(db, 1, '500');

  assert.equal(payment.ok, true);
  assert.equal(payment.customer.totalSettled, 1700);
  assert.equal(payment.customer.balance, 732.01);
  assert.equal(payment.settlement.amount, 500);

  const expected = structuredClone(db);
  for (const amount of ['not a number', ' ', NaN, Infinity, 'Infinity', Number.MAX_VALUE, true, [500], null]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, expected);
  }
});

test('fiscal years still use the April boundary for both date formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});
