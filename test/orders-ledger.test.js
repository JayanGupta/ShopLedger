'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function sampleOrders() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function sampleCustomer() {
  return {
    nextSettlementId: 1,
    settlements: [],
    customers: [{
      id: 7,
      name: 'Meera',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('orders.list sorts mixed DD/MM/YYYY dates by calendar date', () => {
  const result = orders.list(sampleOrders());
  assert.deepEqual(result.map((order) => order.id), [1, 2, 3]);
});

test('YYYY-MM-DD from filter keeps dates on or after the date', () => {
  const result = orders.list(sampleOrders(), { from: '2022-01-01' });
  assert.deepEqual(result.map((order) => order.id), [1, 2]);
});

test('YYYY-MM-DD to filter keeps dates on or before the date', () => {
  const result = orders.list(sampleOrders(), { to: '2022-01-30' });
  assert.deepEqual(result.map((order) => order.id), [2, 3]);
});

test('dates.normalizeDateKey returns DD/MM/YYYY for picker and stored dates', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('date range includes both endpoints across years and preserves same-day order', () => {
  const db = sampleOrders();
  db.orders.push({ id: 4, date: '30/01/2022' });
  const range = { from: '2021-12-28', to: '2022-01-30' };
  assert.deepEqual(orders.list(db, range).map(o => o.id), [2, 4, 3]);
  assert.deepEqual(orders.list(db, { from: '2022-02-01', to: '2022-02-28' }), []);
});

test('date range combines with customer search and status', () => {
  const db = sampleOrders();
  db.orders.push({ id: 4, date: '14/01/2022', customer: 'Meera', status: 'pending' });
  const filters = { from: '2022-01-01', to: '2022-01-31', search: 'meera', status: 'pending' };
  assert.deepEqual(orders.list(db, filters).map(o => o.id), [4]);
  assert.deepEqual(orders.list(db, { ...filters, status: 'completed' }), []);
});

for (const amount of [500, '500']) {
  test('settle ₹500 from a ' + typeof amount, () => {
    const db = sampleCustomer();
    const result = ledger.recordSettlement(db, 7, amount);
    assert.equal(result.ok, true);
    assert.equal(result.customer.totalSettled, 1700);
    assert.equal(result.customer.balance, 732.01);
    assert.equal(db.settlements[0].amount, 500);
  });
}

test('repeated decimal payments retain paise and distinct settlement IDs', () => {
  const db = sampleCustomer();
  for (const amount of ['500.50', 0.1, '0.20']) {
    assert.equal(ledger.recordSettlement(db, 7, amount).ok, true);
  }
  assert.equal(db.customers[0].totalSettled, 1700.8);
  assert.equal(db.customers[0].balance, 731.21);
  assert.deepEqual(db.settlements.map(s => s.id), [3, 2, 1]);
});

test('invalid amounts leave customer, settlement history and next ID intact', () => {
  const db = sampleCustomer();
  for (const amount of [0, -25, '0', '-1', '', ' ', 'invalid', null, undefined,
    true, false, [500], {}, NaN, Infinity, 'Infinity', '0.001']) {
    assert.equal(ledger.recordSettlement(db, 7, amount).ok, false, String(amount));
    assert.deepEqual(db, sampleCustomer());
  }
});
