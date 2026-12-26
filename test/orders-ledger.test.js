const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

const march = '15/03/2022';
const january = '30/01/2022';
const december = '28/12/2021';

function listed(filters) {
  const db = { orders: [january, march, december].map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

test('Newest order first', () => {
  assert.deepEqual(listed(), [march, january, december]);
});

test('Picker bounds include both endpoints', () => {
  assert.deepEqual(listed({ from: '2022-01-30' }), [march, january]);
  assert.deepEqual(listed({ to: '2022-01-30' }), [january, december]);
  assert.deepEqual(listed({ from: '2021-12-28', to: '2022-03-15' }), [march, january, december]);
});

test('normalizeDateKey accepts both formats', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), march);
  assert.equal(dates.normalizeDateKey(march), march);
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return { nextSettlementId: 501, settlements: [], customers: [
    { id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }
  ] };
}

function payment(amount, settled, balance) {
  const db = account();
  const result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, settled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements[0].amount, 500);
}

test('Numeric settlement', () => payment(500, 1700, 732.01));

test('String settlement', () => {
  payment('500', 1700, 732.01);
});

function reject(amount) {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('Reject zero and negative', () => {
  reject(0);
  reject(-500);
});

test('Reject non-numeric text', () => reject('abc'));

test('Inclusive range spans January to March', () => {
  assert.deepEqual(listed({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
});

test('Only finite numeric payments change the account', () => {
  for (const invalid of [true, [500], Infinity, 'Infinity', '500abc', null, ' ']) {
    reject(invalid);
  }
  payment('500', 1700, 732.01);
});
