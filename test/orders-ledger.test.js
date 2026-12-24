var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function history() {
  return { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1007, date: '04/03/2022' },
    { id: 1008, date: '15/03/2022' }
  ] };
}

function ids(list) {
  return list.map(function (order) { return order.id; });
}

function account() {
  return {
    customers: [{
      id: 7, name: 'Meera Joshi', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01
    }],
    nextSettlementId: 501,
    settlements: []
  };
}

test('history sorts newest first without reordering stored orders', function () {
  var db = history();
  assert.deepEqual(ids(orders.list(db)), [1008, 1007, 1004, 1001]);
  assert.deepEqual(db, history());
});

test('January excludes other months', function () {
  var range = { from: '2022-01-01', to: '2022-01-31' };
  assert.deepEqual(ids(orders.list(history(), range)), [1004]);
});

test('fiscal year changes in April for both formats', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-03-31'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
  assert.equal(dates.getFiscalYear(''), 'FY21-22');
});

test('numeric settlement updates balance and records payment', function () {
  var db = account();
  assert.equal(ledger.listCustomers(db)[0].balance, 1232.01);
  var result = ledger.recordSettlement(db, '7', 500, 'cash', 'Deposit');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(db.settlements[0].amount, 500);
  assert.equal(db.settlements[0].mode, 'cash');
  assert.equal(db.settlements[0].note, 'Deposit');
  assert.equal(db.nextSettlementId, 502);
});

test('browser amount adds to the previous total', function () {
  var result = ledger.recordSettlement(account(), '7', '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('equal dates sort by descending numeric id across formats', function () {
  var db = { orders: [
    { id: 10, date: '2022-02-01' },
    { id: 9, date: '01/02/2022' },
    { id: 11, date: '01/02/2022' },
    { id: 12, date: '31/01/2022' }
  ] };
  assert.deepEqual(ids(orders.list(db)), [11, 10, 9, 12]);
});

test('inclusive bounds work together and separately', function () {
  var db = history();
  db.orders.push({ id: 1002, date: '01/01/2022' }, { id: 1005, date: '31/01/2022' });
  assert.deepEqual(ids(orders.list(db, { from: '2022-01-01', to: '2022-01-31' })),
    [1005, 1004, 1002]);
  assert.deepEqual(ids(orders.list(db, { from: '2022-01-31' })), [1008, 1007, 1005]);
  assert.deepEqual(ids(orders.list(db, { to: '2022-01-01' })), [1002, 1001]);
});

test('first settlement starts at zero and rounds to paise', function () {
  var db = account();
  delete db.customers[0].totalSettled;
  var result = ledger.recordSettlement(db, 7, 1.005);
  assert.equal(result.customer.totalSettled, 1.01);
  assert.equal(result.customer.balance, 2431);
  assert.equal(db.settlements[0].amount, 1.01);
});

test('successive browser payments add numerically', function () {
  var db = account();
  ledger.recordSettlement(db, 7, '500');
  ledger.recordSettlement(db, 7, '0.105');
  assert.equal(db.customers[0].totalSettled, 1700.11);
  assert.equal(ledger.listCustomers(db)[0].balance, 731.90);
});

[0, '0', -1, '-1', '', '  ', null, undefined, 'abc', '5abc', NaN,
  Infinity, -Infinity, 'Infinity', true, false, [], [500], {}, 0.001
].forEach(function (amount) {
  test('rejects ' + typeof amount + ' ' + String(amount) + ' without mutation', function () {
    var db = account();
    var result = ledger.recordSettlement(db, 7, amount);
    assert.equal(result.ok, false);
    assert.deepEqual(db, account());
  });
});

test('customer route audits the recorded amount', function () {
  var db = account();
  var message;
  var settle;
  var router = {
    get: function () {},
    post: function (path, handler) {
      if (path === '/customers/:id/settle') settle = handler;
    }
  };
  var modules = {
    express: { Router: function () { return router; } },
    '../lib/ledger': ledger,
    '../lib/store': {
      read: function () { return db; },
      appendAudit: function (data, action, details) { message = details; },
      write: function () {}
    }
  };
  var source = require('node:fs').readFileSync(require.resolve('../routes/customers'), 'utf8');
  var load = require('node:vm').compileFunction(source, ['require', 'module']);
  load(function (name) { return modules[name]; }, {});
  settle({ params: { id: '7' }, body: { amount: '500.125' } }, {
    status: function (code) { assert.equal(code, 201); return this; },
    json: function () {}
  });
  assert.equal(message, 'Meera Joshi settled ₹500.13 via UPI');
  assert.equal(db.settlements[0].amount, 500.13);
});
