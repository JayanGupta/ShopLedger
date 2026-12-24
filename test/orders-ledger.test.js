const test = require('node:test');
const assert = require('node:assert').strict;
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const march = '15/03/2022';
const january = '30/01/2022';
const december = '28/12/2021';

function history(filters) {
  const db = { orders: [march, december, january].map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

test('Sorts newest first', () => {
  assert.deepEqual(history(), [march, january, december]);
});

test('From includes January and March', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
});

test('To includes earlier months', () => {
  assert.deepEqual(history({ to: '2022-03-15' }), [march, january, december]);
});

test('Cross-year range includes both endpoints', () => {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }), [march, january, december]);
});

test('Date keys sort chronologically', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(march), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0,
      totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: numeric payment reduces balance', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, 500);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('String payment adds numerically', () => {
  const db = account();
  const result = ledger.recordSettlement(db, 1, '500');
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

function rejects(amount) {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: rejects zero', () => rejects(0));
test('CURRENT BEHAVIOUR: rejects negative amounts', () => rejects(-5));

test('Rejects non-numeric text', () => rejects('oops'));

test('Inclusive picker range keeps newest orders first', () => {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
});

test('Payment strings and numbers have identical effects', () => {
  const db = account();
  ledger.recordSettlement(db, 1, '500');
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.customers[0].totalSettled, 1700);
});

test('Invalid payments leave the entire account unchanged', () => {
  for (const value of ['oops', '500abc', 'Infinity', Infinity, NaN, '', ' ', null, true, [500], {}, '0', '-5']) {
    rejects(value);
  }
});

test('Fiscal years still change on April 1', () => {
  assert.equal(dates.getFiscalYear('31/03/2023'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2023-04-01'), 'FY23-24');
});
