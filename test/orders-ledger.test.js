var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

var orderDb = {
  orders: [
    { id: 1, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' },
    { id: 3, date: '28/12/2021' }
  ]
};

function listedDates(filters) {
  return orders.list(orderDb, filters).map(function (order) {
    return order.date;
  });
}

function makeLedgerDb() {
  return {
    customers: [{
      id: 1,
      name: 'Test Customer',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

function assertRecordedSettlement(db, result, amount) {
  assert.equal(result.ok, true);
  assert.strictEqual(result.customer, db.customers[0]);
  assert.equal(db.settlements.length, 1);
  assert.strictEqual(db.settlements[0], result.settlement);
  assert.equal(result.settlement.id, 501);
  assert.equal(result.settlement.customerId, 1);
  assert.equal(result.settlement.amount, amount);
  assert.equal(db.nextSettlementId, 502);
}

test('default order sorts newest first', function () {
  assert.deepEqual(listedDates(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('from filter excludes older orders and includes its boundary', function () {
  assert.deepEqual(listedDates({ from: '2022-03-15' }), [
    '15/03/2022'
  ]);
});

test('to filter excludes later orders and includes its boundary', function () {
  assert.deepEqual(listedDates({ to: '2022-01-30' }), [
    '30/01/2022', '28/12/2021'
  ]);
});

test('bounded March filter excludes the December order', function () {
  assert.deepEqual(listedDates({ from: '2022-03-15', to: '2022-03-29' }), [
    '15/03/2022'
  ]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns day-first keys', function () {
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '15/03/2022');
  assert.equal(dates.normalizeDateKey(' 30/01/2022 '), '30/01/2022');
  assert.equal(dates.normalizeDateKey(''), '');
  assert.equal(dates.normalizeDateKey(undefined), '');
});

test('CURRENT BEHAVIOUR: numeric settlement updates the balance', function () {
  var db = makeLedgerDb();
  var result = ledger.recordSettlement(db, 1, 500);

  assertRecordedSettlement(db, result, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('string settlement updates the balance numerically', function () {
  var db = makeLedgerDb();
  var result = ledger.recordSettlement(db, 1, '500');

  assertRecordedSettlement(db, result, 500);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

[0, -1].forEach(function (amount) {
  test('CURRENT BEHAVIOUR: settlement rejects ' + amount, function () {
    var db = makeLedgerDb();
    var result = ledger.recordSettlement(db, 1, amount);

    assert.deepEqual(result, {
      ok: false,
      error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, makeLedgerDb());
  });
});

test('invalid settlement amounts leave the ledger unchanged', function () {
  ['abc', ' ', 'Infinity', Infinity, NaN, true, null, [500], {}].forEach(function (amount) {
    var db = makeLedgerDb();
    assert.deepEqual(ledger.recordSettlement(db, 1, amount), {
      ok: false,
      error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, makeLedgerDb());
  });
});

test('order history and Khata settlements use chronological dates and numeric amounts', function () {
  var db = makeLedgerDb();
  var result = ledger.recordSettlement(db, 1, '500');
  var sameDay = orders.list({
    orders: [{ id: 1, date: '15/03/2022' }, { id: 2, date: '15/03/2022' }]
  });

  assert.deepEqual({
    newestFirst: listedDates(),
    marchOrders: listedDates({ from: '2022-03-01', to: '2022-03-31' }),
    totalSettled: result.customer.totalSettled,
    balance: result.customer.balance
  }, {
    newestFirst: ['15/03/2022', '30/01/2022', '28/12/2021'],
    marchOrders: ['15/03/2022'],
    totalSettled: 1700,
    balance: 732.01
  });
  assert.deepEqual(sameDay.map(function (order) { return order.id; }), [2, 1]);

  var fractionalDb = makeLedgerDb();
  ledger.recordSettlement(fractionalDb, 1, '0.004');
  ledger.recordSettlement(fractionalDb, 1, '0.004');
  assert.equal(fractionalDb.customers[0].balance, 1232);
  assert.deepEqual(fractionalDb.settlements.map(function (entry) { return entry.amount; }), [0.004, 0.004]);
});
