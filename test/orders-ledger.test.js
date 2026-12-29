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
    customers: [{
      id: 1, name: 'Meera', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('Newest orders first across calendar years', () => {
  assert.deepEqual(history(), [march, january, december]);
});

test('January picker excludes other months', () => {
  assert.deepEqual(history({ from: '2022-01-01', to: '2022-01-31' }),
    [january]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first strings', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), march);
  assert.equal(dates.normalizeDateKey(march), march);
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: numeric 500', () => {
  const result = ledger.recordSettlement(account(), 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('String 500 adds numerically', () => {
  const result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negatives rejected', () => {
  for (const amount of [0, -1, '0', '-1']) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('Nonnumeric text is rejected without changing the account', () => {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, account());
});

test('Picker boundaries are inclusive across years and months', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
  assert.deepEqual(history({ to: '2022-01-30' }), [january, december]);
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-01-30' }),
    [january, december]);
});

test('String settlements update numeric totals and reject invalid follow-ups', () => {
  const db = account();
  const payment = ledger.recordSettlement(db, 1, '500');
  assert.equal(payment.customer.balance, 732.01);
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
  const saved = structuredClone(db);
  for (const value of [' ', '500x', 'Infinity', NaN, Infinity, true, [500], null]) {
    assert.equal(ledger.recordSettlement(db, 1, value).ok, false);
    assert.deepEqual(db, saved);
  }
});
