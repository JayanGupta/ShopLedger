var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

var march = '15/03/2022';
var january = '30/01/2022';
var december = '28/12/2021';

function history(filters) {
  var db = { orders: [{ date: december }, { date: march }, { date: january }] };
  return orders.list(db, filters).map(function (order) { return order.date; });
}

test('Picker bounds include both endpoints across months, newest first', function () {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-03-15' }), [march, january]);
});

test('Equal dates preserve input order without mutating stored orders', function () {
  var db = { orders: [{ id: 1, date: january }, { id: 2, date: march }, { id: 3, date: march }] };
  assert.deepEqual(orders.list(db).map(function (o) { return o.id; }), [2, 3, 1]);
  assert.deepEqual(db.orders.map(function (o) { return o.id; }), [1, 2, 3]);
});

test('Meera pays 500 through the text input and owes 732.01', function () {
  var db = account();
  var result = ledger.recordSettlement(db, '1', '500');
  assert.equal(result.customer.balance, 732.01);
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('Reject malformed or non-finite payments without changing the account', function () {
  [true, [500], {}, null, ' ', '500abc', 'Infinity', Infinity, NaN, '0', '-1',
    '0.001', '0x10', Number.MAX_VALUE].forEach(reject);
});

test('Decimal payments preserve paise and reject a corrupt prior total', function () {
  settle('500.25', 1700.25, 731.76, 500.25);
  var db = account();
  db.customers[0].totalSettled = '1200abc';
  assert.equal(ledger.recordSettlement(db, 1, '500').ok, false);
  assert.equal(db.customers[0].totalSettled, '1200abc');
  assert.equal(db.settlements.length, 0);
});

test('Default sort is newest first across years', function () {
  assert.deepEqual(history(), [march, january, december]);
});

test('From January excludes December', function () {
  assert.deepEqual(history({ from: '2022-01-01' }), [march, january]);
});

test('To January excludes March', function () {
  assert.deepEqual(history({ to: '2022-01-31' }), [january, december]);
});

test('January range includes only January', function () {
  assert.deepEqual(history({ from: '2022-01-01', to: '2022-01-31' }), [january]);
});

test('normalizeDateKey returns year-first text for both formats', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(march), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: fiscal year rolls over in April', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

function account() {
  return {
    customers: [{ id: 1, name: 'Meera', openingBalance: 0, totalBilled: 2432.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

function settle(amount, totalSettled, balance, entryAmount) {
  var db = account();
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, totalSettled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements.length, 1);
  assert.equal(db.settlements[0].amount, entryAmount);
  assert.equal(db.nextSettlementId, 502);
}

function reject(amount) {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: numeric 500 reduces the balance', function () {
  settle(500, 1700, 732.01, 500);
});

test('String 500 updates numeric totals and the settlement entry', function () {
  settle('500', 1700, 732.01, 500);
});

test('CURRENT BEHAVIOUR: zero is rejected', function () { reject(0); });
test('CURRENT BEHAVIOUR: negative amount is rejected', function () { reject(-500); });

test('Non-numeric text is rejected without mutation', function () {
  reject('abc');
});
