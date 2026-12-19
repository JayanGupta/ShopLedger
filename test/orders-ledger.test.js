var test = require('node:test');
var assert = require('node:assert/strict');
var dates = require('../lib/dates');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

function orderIds(filters) {
  var db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1002, date: '05/01/2022' },
    { id: 1003, date: '14/01/2022', status: 'pending' },
    { id: 1004, date: '30/01/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };
  var result = orders.list(db, filters);
  assert.equal(db.orders[0].date, '28/12/2021');
  return result.map(function (order) { return order.id; });
}

test('stored dates and picker dates have the same chronological key', function () {
  assert.equal(dates.normalizeDateKey('29/02/2024'), '2024-02-29');
  assert.equal(dates.normalizeDateKey('2024-02-29'), '2024-02-29');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('fiscal year still changes on April 1 for both date formats', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('order history is newest first across months and years', function () {
  assert.deepEqual(orderIds(), [1008, 1007, 1004, 1003, 1002, 1001]);
});

test('January picker range excludes other months and respects status', function () {
  var filters = { from: '2022-01-01', to: '2022-01-31' };
  assert.deepEqual(orderIds(filters), [1004, 1003, 1002]);
  filters.status = 'pending';
  assert.deepEqual(orderIds(filters), [1003]);
});

test('open-ended and cross-month ranges include their boundaries', function () {
  assert.deepEqual(orderIds({ from: '2022-01-30' }), [1008, 1007, 1004]);
  assert.deepEqual(orderIds({ to: '2022-01-05' }), [1002, 1001]);
  assert.deepEqual(orderIds({ from: '2022-01-30', to: '2022-03-04' }), [1007, 1004]);
  assert.deepEqual(orderIds({ from: '2022-03-04', to: '2022-01-30' }), []);
});

test('same-day orders use descending numeric IDs within the selected range', function () {
  var db = { orders: [
    { id: 9, date: '01/04/2022' },
    { id: 11, date: '01/04/2022' },
    { id: 10, date: '01/04/2022' }
  ] };
  var result = orders.list(db, { from: '2022-04-01', to: '2022-04-01' });
  assert.deepEqual(result.map(function (order) { return order.id; }), [11, 10, 9]);
});

function account() {
  return {
    customers: [{
      id: 1, name: 'Test account', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

[500, '500'].forEach(function (amount) {
  test('settlement updates the customer and entry for a ' + typeof amount, function () {
    var db = account();
    var result = ledger.recordSettlement(db, '1', amount, 'cash', 'Payment');
    assert.equal(result.ok, true);
    assert.equal(db.customers[0].totalSettled, 1700);
    assert.equal(db.customers[0].balance, 732.01);
    assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
    assert.equal(db.settlements.length, 1);
    assert.equal(db.settlements[0].amount, 500);
    assert.equal(db.settlements[0].mode, 'cash');
    assert.equal(db.nextSettlementId, 502);
  });
});

test('decimal payments accumulate numerically even with a stored string total', function () {
  var db = account();
  db.customers[0].totalSettled = '1200';
  ledger.recordSettlement(db, 1, '0.10');
  ledger.recordSettlement(db, 1, 0.20);
  assert.equal(db.customers[0].totalSettled, 1200.30);
  assert.equal(db.customers[0].balance, 1231.71);
  assert.equal(db.settlements[0].id, 502);
});

test('invalid payments leave the account, history and next ID untouched', function () {
  [0, '0', -1, '-1', '', ' ', null, undefined, 'bad', '500abc', NaN,
    Infinity, 'Infinity', true, [500], {}, '1e308'].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, account());
  });
});

test('sub-paise amounts cannot create a payment that differs from the balance change', function () {
  ['0.001', 1.005].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  });
});

test('date keys reject invalid calendar days and malformed formats', function () {
  ['29/02/1900', '2022-02-29', '31/04/2024', '2024-13-01', '00/01/2022',
    '2024-02-30', '2024/01/02', '1/2/2022', 'bad', null].forEach(function (value) {
    assert.equal(dates.normalizeDateKey(value), '', String(value));
  });
  assert.equal(dates.normalizeDateKey(' 29/02/2000 '), '2000-02-29');
});

test('invalid dates sort last and never match an active range', function () {
  var db = { orders: [{ id: 1, date: 'bad' }, { id: 2, date: '01/01/2022' }, { id: 3 }] };
  assert.deepEqual(orders.list(db).map(function (o) { return o.id; }), [2, 1, 3]);
  assert.deepEqual(orders.list(db, { to: '2022-01-01' }), [db.orders[1]]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01' }), [db.orders[1]]);
});

test('invalid bounds cannot silently widen a search', function () {
  assert.deepEqual(orderIds({ from: '2021-02-29' }), []);
  assert.deepEqual(orderIds({ to: 'bad' }), []);
});

test('date, search and status filters all apply together', function () {
  var filters = { from: '05/01/2022', to: '30/01/2022', status: 'completed', search: '02' };
  assert.deepEqual(orderIds(filters), [1002]);
});

test('100 seeded date ranges agree with chronological day offsets', function () {
  var seed = 20240229;
  function nextDay() {
    seed = (seed * 16807) % 2147483647;
    return seed % 1826;
  }
  function iso(day) {
    return new Date(Date.UTC(2020, 0, 1 + day)).toISOString().slice(0, 10);
  }

  var db = { orders: [] };
  for (var i = 0; i < 50; i++) {
    var day = nextDay();
    db.orders.push({ id: i, day: day, date: iso(day).split('-').reverse().join('/') });
  }
  for (var n = 0; n < 100; n++) {
    var a = nextDay();
    var b = nextDay();
    var from = Math.min(a, b);
    var to = Math.max(a, b);
    var expected = db.orders.filter(function (o) {
      return o.day >= from && o.day <= to;
    }).sort(function (x, y) { return y.day - x.day || y.id - x.id; });
    var actual = orders.list(db, { from: iso(from), to: iso(to) });
    assert.deepEqual(actual, expected, iso(from) + ' through ' + iso(to));
  }
});

test('only ordinary decimal payments with safely representable paise are accepted', function () {
  ['0x10', '0b11', '1e3', '1.00000000000000001', '9007199254740992',
    Number.MAX_SAFE_INTEGER, '90071992547409.91'].forEach(function (amount) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false, String(amount));
    assert.deepEqual(db, account());
  });
});

test('a missing customer cannot receive a payment', function () {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 42, 1).ok, false);
  assert.deepEqual(db, account());
});

test('a full payment frees credit for a new charge and reversal', function () {
  var db = account();
  var customer = db.customers[0];
  customer.creditLimit = 1500;
  assert.equal(ledger.chargeOrderToKhata(db, 1, 300).ok, false);
  assert.equal(ledger.recordSettlement(db, 1, ' 1232.01 ').ok, true);
  assert.equal(customer.balance, 0);
  assert.equal(ledger.chargeOrderToKhata(db, 1, 1500).ok, true);
  assert.equal(customer.balance, 1500);
  ledger.reverseOrderDebit(db, 1, 1500);
  assert.equal(customer.balance, 0);
  assert.equal(customer.totalSettled, 2432.01);
});

test('500 repeatable payments agree with an independent integer-paise balance', function () {
  var seed = 1701;
  for (var i = 0; i < 100; i++) {
    var db = account();
    var due = 123201;
    for (var j = 0; j < 5; j++) {
      seed = (seed * 16807) % 2147483647;
      var paise = 1 + seed % 50000;
      var amount = j % 2 ? paise / 100 : (paise / 100).toFixed(2);
      var result = ledger.recordSettlement(db, 1, amount);
      due -= paise;
      assert.equal(result.ok, true);
      assert.equal(result.settlement.amount, paise / 100);
      assert.equal(result.customer.balance, due / 100, 'seed ' + seed);
      assert.equal(result.customer.totalSettled, (243201 - due) / 100);
    }
  }
});

test('customer route persists and audits only accepted payments', function (t) {
  var router = require('../routes/customers');
  var store = require('../lib/store');
  var db = account();
  t.mock.method(store, 'read', function () { return db; });
  var write = t.mock.method(store, 'write', function () {});
  var audit = t.mock.method(store, 'appendAudit', function () {});

  function settle(amount) {
    var req = { method: 'POST', url: '/customers/1/settle', body: { amount: amount } };
    var res = {
      status: function (code) { this.statusCode = code; return this; },
      json: function (body) { this.body = body; }
    };
    router(req, res, assert.fail);
    return res;
  }

  assert.equal(settle('invalid').statusCode, 400);
  assert.deepEqual(db, account());
  assert.equal(write.mock.callCount(), 0);
  assert.equal(audit.mock.callCount(), 0);

  var response = settle('0500.00');
  assert.equal(response.statusCode, 201);
  assert.equal(response.body.customer.balance, 732.01);
  assert.equal(write.mock.callCount(), 1);
  assert.equal(audit.mock.callCount(), 1);
  assert.deepEqual(audit.mock.calls[0].arguments, [db, 'KHATA_SETTLEMENT', 'Test account settled ₹500 via UPI']);
});
