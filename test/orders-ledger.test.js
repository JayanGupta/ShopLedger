const { test } = require('node:test');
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

test('Newest date first across months and years', () => {
  assert.deepEqual(history(), [march, january, december]);
});

test('Picker bounds are inclusive across months', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
  assert.deepEqual(history({ to: '2022-01-30' }), [january, december]);
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns display dates', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), march);
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), march);
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 200, totalBilled: 2232.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

function payment(amount, settled, balance) {
  const db = account();
  const result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, settled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements[0].amount, 500);
}

test('CURRENT BEHAVIOUR: numeric payment', () => {
  payment(500, 1700, 732.01);
});

test('String payment adds numerically', () => {
  payment('500', 1700, 732.01);
});

function reject(amount) {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: zero and negative payments rejected', () => {
  reject(0);
  reject(-500);
});

test('Reject non-numeric payment without mutation', () => {
  reject('abc');
});

test('Year boundary includes both endpoints and preserves ties', () => {
  const db = { orders: [december, january, january, march].map((date, id) => ({ id, date })) };
  const result = orders.list(db, { from: '2021-12-28', to: '2022-01-30' });
  assert.deepEqual(result.map(o => o.id), [1, 2, 0]);
  assert.deepEqual(db.orders.map(o => o.id), [0, 1, 2, 3]);
});

test('Successive decimal payments remain numeric', () => {
  const db = account();
  for (const amount of ['499.90', '0.10']) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, true);
  }
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.deepEqual(db.settlements.map(s => s.amount), [0.1, 499.9]);
});

test('Reject invalid payment types without mutation', () => {
  for (const amount of [true, [500], {}, null, '', ' ', 'Infinity', Infinity, NaN, '0', '-1']) {
    reject(amount);
  }
});
