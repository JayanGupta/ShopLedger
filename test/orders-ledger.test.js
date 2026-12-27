const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const march = '15/03/2022';
const january = '30/01/2022';
const december = '28/12/2021';

function history(filters) {
  const db = { orders: [january, march, december].map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 7
  };
}

test('Newest date first', () => {
  assert.deepEqual(history(), [march, january, december]);
});

test('Picker bounds are inclusive', () => {
  const from = '2022-01-30';
  const to = '2022-03-15';
  assert.deepEqual(history({ from }), [march, january]);
  assert.deepEqual(history({ to }), [march, january, december]);
  assert.deepEqual(history({ from, to }), [march, january]);
});

test('Year-first keys', () => {
  assert.equal(dates.normalizeDateKey(march), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
});

test('Fiscal year rolls over in April', () => {
  assert.equal(dates.getFiscalYear('31/03/2024'), 'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'), 'FY24-25');
});

test('Numeric 500 reduces balance', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('String 500 reduces balance', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('Zero and negative payments leave no changes', () => {
  for (const amount of [0, -500, '0', '-500']) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('Invalid payments leave the account unchanged', () => {
  for (const amount of ['abc', '500abc', '', ' ', null, true, [500], {}, NaN, Infinity, 'Infinity', 0.001, '1.234']) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('Year boundary includes both dates with newest first', () => {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-01-30' }), [january, december]);
  assert.deepEqual(history({ from: '2021-12-28' }), [march, january, december]);
});

test('Decimal payment strings add numerically across settlements', () => {
  const db = account();
  ledger.recordSettlement(db, 1, '499.90');
  ledger.recordSettlement(db, 1, '0.10');
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
});
