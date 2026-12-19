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
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    nextSettlementId: 1,
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: default order', () => {
  assert.deepEqual(history(), [march, january, december]);
});

test('CURRENT BEHAVIOUR: from only', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
});

test('CURRENT BEHAVIOUR: to only', () => {
  assert.deepEqual(history({ to: '2022-01-30' }), [january, december]);
});

test('CURRENT BEHAVIOUR: picker range', () => {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }), [march, january, december]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(march), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

function checkPayment(amount, settled, balance) {
  const db = account();
  const result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, settled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements.length, 1);
  assert.equal(db.settlements[0].amount, 500);
}

test('CURRENT BEHAVIOUR: numeric 500', () => {
  checkPayment(500, 1700, 732.01);
});

test('CURRENT BEHAVIOUR: string 500', () => {
  checkPayment('500', 1700, 732.01);
});

function checkRejected(amount) {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: zero', () => checkRejected(0));
test('CURRENT BEHAVIOUR: negative', () => checkRejected(-500));

test('CURRENT BEHAVIOUR: non-numeric', () => {
  checkRejected('abc');
});

test('History includes both picker boundaries newest first', () => {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('Khata accepts numeric strings and rejects invalid values without mutation', () => {
  checkPayment('500', 1700, 732.01);
  for (const value of [' ', 'Infinity', Infinity, NaN, true, [500], {}, null, '500abc']) {
    checkRejected(value);
  }
});
