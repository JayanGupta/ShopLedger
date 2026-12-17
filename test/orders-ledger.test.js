var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

var march = '15/03/2022';
var january = '30/01/2022';
var december = '28/12/2021';

function history(filters) {
  var db = { orders: [january, december, march].map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('Default order is newest first', () => {
  assert.deepEqual(history(), [march, january, december]);
});

test('Picker bounds are inclusive across months and years', () => {
  assert.deepEqual(history({ from: '2022-01-30' }), [march, january]);
  assert.deepEqual(history({ to: '2022-01-30' }), [january, december]);
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }), [march, january, december]);
});

test('CURRENT BEHAVIOUR: date normalization', () => {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), march);
  assert.equal(dates.normalizeDateKey(march), march);
  assert.equal(dates.normalizeDateKey(''), '');
});

function checkPayment(amount, settled, balance) {
  var db = account();
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, settled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.nextSettlementId, 502);
}

test('CURRENT BEHAVIOUR: numeric payment', () => {
  checkPayment(500, 1700, 732.01);
});

test('String payment is added numerically', () => {
  checkPayment('500', 1700, 732.01);
});

function rejected(amount) {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: zero and negative payments', () => {
  rejected(0);
  rejected(-500);
});

test('Non-numeric payment leaves the ledger unchanged', () => {
  rejected('abc');
});

test('Year boundary includes both endpoints and preserves same-day order', () => {
  var db = { orders: ['31/12/2021', '01/01/2022', '01/01/2022', '02/01/2022']
    .map((date, id) => ({ id, date })) };
  var result = orders.list(db, { from: '2021-12-31', to: '2022-01-01' });
  assert.deepEqual(result.map(order => order.id), [1, 2, 0]);
});

test('Decimal string and number payments accumulate in paise', () => {
  var db = account();
  ledger.recordSettlement(db, 1, '499.90');
  ledger.recordSettlement(db, 1, 0.10);
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.deepEqual(db.settlements.map(entry => entry.amount), [0.10, 499.90]);
});

test('Reject invalid payment types and non-finite values without mutation', () => {
  [true, [500], {}, null, '', ' ', 'Infinity', Infinity, NaN, '0', '-1'].forEach(rejected);
});

test('Reject fractions of a paise and unsafe totals', () => {
  rejected('0.001');
  rejected(Number.MAX_SAFE_INTEGER);
});

test('Do not compound a malformed settlement total', () => {
  var db = account();
  db.customers[0].totalSettled = '1200abc';
  var before = structuredClone(db);
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, false);
  assert.deepEqual(db, before);
});
