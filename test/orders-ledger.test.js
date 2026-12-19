var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function history(filters) {
  var db = { orders: ['15/03/2022', '30/01/2022', '28/12/2021'].map(date => ({ date })) };
  return orders.list(db, filters).map(order => order.date);
}

test('history sorts newest first across months and years', function () {
  assert.deepEqual(history(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('from January 30 includes March and January 30', function () {
  assert.deepEqual(history({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
});

test('to January 30 includes January 30 and December', function () {
  assert.deepEqual(history({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
});

test('CURRENT BEHAVIOUR: same-day bounds include the matching date', function () {
  assert.deepEqual(history({ from: '2022-01-30', to: '2022-01-30' }), ['30/01/2022']);
});

test('date keys use year-first text for either format', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return {
    customers: [{ id: 7, name: 'Meera', openingBalance: 400, totalBilled: 2032.01,
      totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 10
  };
}

test('CURRENT BEHAVIOUR: numeric 500 reduces the balance', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 7, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('string 500 reduces the balance numerically', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 7, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
});

test('CURRENT BEHAVIOUR: zero and negative payments leave the ledger unchanged', function () {
  for (var amount of [0, -1, '0', '-1']) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 7, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('non-numeric text leaves the ledger unchanged', function () {
  var db = account();
  var result = ledger.recordSettlement(db, 7, 'abc');
  assert.equal(result.ok, false);
  assert.deepEqual(db, account());
});

test('cross-year range includes both endpoints, newest first', function () {
  assert.deepEqual(history({ from: '2021-12-28', to: '2022-03-15' }),
    ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('fiscal years still change in April for either date format', function () {
  assert.equal(dates.getFiscalYear('31/03/2023'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2023-04-01'), 'FY23-24');
});

test('text and numeric payments produce identical ledger entries and balances', function () {
  var numeric = account();
  var text = account();
  assert.equal(ledger.recordSettlement(numeric, 7, 500).ok, true);
  assert.equal(ledger.recordSettlement(text, 7, '500').ok, true);
  assert.deepEqual(text, numeric);
});

test('invalid types, non-finite and overflowing payments cannot mutate the ledger', function () {
  for (var amount of [true, [500], {}, ' ', null, undefined, NaN, Infinity, 'Infinity', '12abc', 1e308]) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 7, amount).ok, false, String(amount));
    assert.deepEqual(db, account());
  }
});

test('fractional paise leave the customer, settlement history and next ID unchanged', function () {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 7, 500).ok, true);
  var before = structuredClone(db);
  for (var amount of [0.001, '0.001', 1.005, '1.005', '500.50000000000000001']) {
    assert.equal(ledger.recordSettlement(db, 7, amount).ok, false, String(amount));
    assert.deepEqual(db, before);
  }
});

test('whole-paise payments credit the exact amount for numeric and text inputs', function () {
  for (var [text, settled, due] of [
    ['0.01', 1200.01, 1232],
    ['0.29', 1200.29, 1231.72],
    ['500', 1700, 732.01],
    ['500.50', 1700.50, 731.51],
    ['500.500', 1700.50, 731.51]
  ]) {
    for (var amount of [text, Number(text)]) {
      var db = account();
      assert.equal(ledger.recordSettlement(db, 7, amount).ok, true);
      assert.equal(db.customers[0].totalSettled, settled);
      assert.equal(db.customers[0].balance, due);
      assert.equal(db.settlements.length, 1);
      assert.equal(db.settlements[0].amount, Number(text));
    }
  }
});
