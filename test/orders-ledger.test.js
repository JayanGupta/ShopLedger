var test = require('node:test');
var assert = require('node:assert/strict');

var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function makeOrderDb() {
  return {
    orders: [
      { id: 'march', date: '15/03/2022' },
      { id: 'january', date: '30/01/2022' },
      { id: 'december', date: '28/12/2021' }
    ]
  };
}

function makeSettlementDb() {
  return {
    nextSettlementId: 501,
    settlements: [],
    customers: [{
      id: 1,
      name: 'Test Customer',
      openingBalance: 0,
      totalBilled: 2432.01,
      totalSettled: 1200,
      balance: 1232.01
    }]
  };
}

test('orders.list sorts mixed DD/MM/YYYY dates newest first', function () {
  var result = orders.list(makeOrderDb());

  assert.deepEqual(result.map(function (order) { return order.id; }), [
    'march', 'january', 'december'
  ]);
});

test('orders.list applies YYYY-MM-DD picker bounds chronologically', function () {
  var db = makeOrderDb();

  assert.deepEqual(orders.list(db, { from: '2021-12-28' }).map(function (order) {
    return order.id;
  }), ['march', 'january', 'december']);

  assert.deepEqual(orders.list(db, { to: '2022-03-15' }).map(function (order) {
    return order.id;
  }), ['march', 'january', 'december']);

  assert.deepEqual(orders.list(db, {
    from: '2021-12-28',
    to: '2022-03-15'
  }).map(function (order) { return order.id; }), ['march', 'january', 'december']);
});

test('CURRENT BEHAVIOUR: dates.normalizeDateKey converts ISO dates and trims other strings', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 2021-12-28 '), '28/12/2021');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey(null), '');
});

test('CURRENT BEHAVIOUR: numeric settlement reduces the ₹1,232.01 balance by ₹500', function () {
  var db = makeSettlementDb();
  var result = ledger.recordSettlement(db, 1, 500, 'cash', 'counter payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('string settlement amount is treated as numeric', function () {
  var db = makeSettlementDb();
  var result = ledger.recordSettlement(db, 1, '500', 'cash', 'JSON request amount');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected without changing the ledger', function () {
  [0, -1].forEach(function (amount) {
    var db = makeSettlementDb();
    var result = ledger.recordSettlement(db, 1, amount, 'cash');

    assert.deepEqual(result, {
      ok: false,
      error: 'Settlement amount must be greater than zero'
    });
    assert.equal(db.customers[0].totalSettled, 1200);
    assert.equal(db.customers[0].balance, 1232.01);
    assert.deepEqual(db.settlements, []);
    assert.equal(db.nextSettlementId, 501);
  });
});

test('non-numeric settlement is rejected without changing ledger values', function () {
  var db = makeSettlementDb();
  var result = ledger.recordSettlement(db, 1, 'not-a-number', 'cash');

  assert.deepEqual(result, {
    ok: false,
    error: 'Settlement amount must be greater than zero'
  });
  assert.equal(db.customers[0].totalSettled, 1200);
  assert.equal(db.customers[0].balance, 1232.01);
  assert.equal(db.settlements.length, 0);
  assert.equal(db.nextSettlementId, 501);
});

test('orders and settlements use real dates and numeric amounts', function () {
  var settlementDb = makeSettlementDb();
  var settlement = ledger.recordSettlement(settlementDb, 1, '500', 'cash');
  var invalidResults = [0, -1, 0.004, 'not-a-number', true, null].map(function (amount) {
    var db = makeSettlementDb();
    var result = ledger.recordSettlement(db, 1, amount, 'cash');
    return {
      ok: result.ok,
      totalSettled: db.customers[0].totalSettled,
      balance: db.customers[0].balance,
      settlementCount: db.settlements.length
    };
  });

  assert.deepEqual({
    newestFirst: orders.list(makeOrderDb()).map(function (order) { return order.id; }),
    dateRange: orders.list(makeOrderDb(), {
      from: '2021-12-28',
      to: '2022-03-15'
    }).map(function (order) { return order.id; }),
    settlement: {
      ok: settlement.ok,
      totalSettled: settlement.customer.totalSettled,
      balance: settlement.customer.balance,
      amount: settlement.settlement.amount
    },
    invalidResults: invalidResults
  }, {
    newestFirst: ['march', 'january', 'december'],
    dateRange: ['march', 'january', 'december'],
    settlement: {
      ok: true,
      totalSettled: 1700,
      balance: 732.01,
      amount: 500
    },
    invalidResults: [0, -1, 0.004, 'not-a-number', true, null].map(function () {
      return {
        ok: false,
        totalSettled: 1200,
        balance: 1232.01,
        settlementCount: 0
      };
    })
  });
});
