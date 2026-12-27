const test = require('node:test');
const assert = require('node:assert').strict;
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

test('history sorts newest first', () => {
  assert.deepEqual(history(), [march, january, december]);
});

test('picker bounds include both endpoints', () => {
  const from = '2022-01-30';
  const to = '2022-03-15';
  assert.deepEqual(history({ from }), [march, january]);
  assert.deepEqual(history({ to }), [march, january, december]);
  assert.deepEqual(history({ from, to }), [march, january]);
  assert.deepEqual(history({ to: from }), [january, december]);
});

test('both date formats produce ISO keys', () => {
  assert.equal(dates.normalizeDateKey(march), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
});

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('numeric 500 leaves 732.01', () => {
  const result = ledger.recordSettlement(account(), 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('string 500 leaves 732.01', () => {
  const result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('zero and negative payments leave the account unchanged', () => {
  for (const amount of [0, -1, '0', '-1']) {
    const db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('non-numeric text is rejected without mutation', () => {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, 'abc').ok, false);
  assert.deepEqual(db, account());
});

test('history crosses year boundaries and keeps equal dates stable', () => {
  const db = { orders: [december, january, january, march].map((date, id) => ({ date, id })) };
  const list = orders.list(db, { from: '2021-12-28', to: '2022-03-15' });
  assert.deepEqual(list.map(o => o.id), [3, 1, 2, 0]);
  assert.equal(dates.getFiscalYear('31/03/2023'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2023-04-01'), 'FY23-24');
});

test('string payments persist numeric totals and reject invalid follow-ups', () => {
  const db = account();
  ledger.recordSettlement(db, 1, '500');
  assert.equal(db.customers[0].balance, 732.01);
  const before = structuredClone(db);
  for (const amount of ['abc', '500x', ' ', true, [500], {}, null, Infinity, 'Infinity', NaN,
    '0.001', Number.MAX_VALUE]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, before);
  }
});
