var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function orderDatabase() {
  return {
    orders: [
      { id: 1, date: '15/03/2022' },
      { id: 2, date: '30/01/2022' },
      { id: 3, date: '28/12/2021' }
    ]
  };
}

function orderDates(db, filters) {
  return orders.list(db, filters).map(function (order) {
    return order.date;
  });
}

function customerDatabase() {
  return {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 1000,
      totalBilled: 1432.01,
      totalSettled: 1200,
      balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

test('CURRENT BEHAVIOUR: order history sorts newest real date first', function () {
  var db = orderDatabase();

  assert.deepEqual(orderDates(db), ['15/03/2022', '30/01/2022', '28/12/2021']);
  assert.deepEqual(db.orders.map(function (order) { return order.id; }), [1, 2, 3]);
});

test('CURRENT BEHAVIOUR: date picker filters use chronological date keys', function () {
  var db = orderDatabase();

  assert.deepEqual(orderDates(db, { from: '2022-02-01' }), [
    '15/03/2022'
  ]);
  assert.deepEqual(orderDates(db, { to: '2022-01-31' }), [
    '30/01/2022', '28/12/2021'
  ]);
  assert.deepEqual(orderDates(db, { from: '2022-01-30', to: '2022-03-15' }), [
    '15/03/2022', '30/01/2022'
  ]);
});

test('CURRENT BEHAVIOUR: normalizeDateKey returns YYYY-MM-DD', function () {
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-01-30'), '2022-01-30');
  assert.equal(dates.normalizeDateKey(' 2021-12-28 '), '2021-12-28');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: fiscal year accepts both date formats', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('CURRENT BEHAVIOUR: numeric settlement updates the balance correctly', function () {
  var db = customerDatabase();
  var result = ledger.recordSettlement(db, 1, 500, 'upi', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.settlement.id, 501);
  assert.equal(result.settlement.customerId, 1);
  assert.equal(db.nextSettlementId, 502);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('CURRENT BEHAVIOUR: string settlement adds numerically to the previous total', function () {
  var db = customerDatabase();
  var result = ledger.recordSettlement(db, 1, '500', 'upi', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.nextSettlementId, 502);
  assert.deepEqual(db.settlements, [result.settlement]);
});

test('CURRENT BEHAVIOUR: zero and negative settlements are rejected', function () {
  [0, -500].forEach(function (amount) {
    var db = customerDatabase();
    var result = ledger.recordSettlement(db, 1, amount);

    assert.deepEqual(result, {
      ok: false, error: 'Settlement amount must be greater than zero'
    });
    assert.deepEqual(db, customerDatabase());
  });
});

test('CURRENT BEHAVIOUR: non-numeric settlement is rejected', function () {
  var db = customerDatabase();
  var result = ledger.recordSettlement(db, 1, 'abc');

  assert.deepEqual(result, {
    ok: false, error: 'Settlement amount must be greater than zero'
  });
  assert.deepEqual(db, customerDatabase());
});

test('Order history sorts chronologically and includes both date-filter boundaries', function () {
  var db = orderDatabase();
  db.orders.push({ id: 4, date: '15/03/2022' });

  assert.deepEqual(orders.list(db).map(function (order) { return order.id; }), [4, 1, 2, 3]);
  assert.deepEqual(orderDates(db, { from: '2022-01-30', to: '2022-03-15' }), [
    '15/03/2022', '15/03/2022', '30/01/2022'
  ]);
  assert.deepEqual(orderDates(db, { from: '2021-12-28', to: '2021-12-28' }), ['28/12/2021']);
});

test('Numeric and JSON string settlement amounts produce the same balance and entry', function () {
  var numericDb = customerDatabase();
  var stringDb = customerDatabase();
  var numericResult = ledger.recordSettlement(numericDb, 1, 500);
  var stringResult = ledger.recordSettlement(stringDb, 1, '500');

  assert.equal(numericResult.ok, true);
  assert.equal(stringResult.ok, true);
  assert.equal(stringResult.customer.totalSettled, 1700);
  assert.equal(stringResult.customer.balance, 732.01);
  assert.equal(stringResult.settlement.amount, 500);
  assert.deepEqual(stringDb, numericDb);
});

test('Invalid settlement amounts are rejected without changing the ledger', function () {
  [0, -500, 'abc', 'Infinity', Infinity, NaN, ' ', null, true, [], {}].forEach(function (amount) {
    var db = customerDatabase();
    var result = ledger.recordSettlement(db, 1, amount);

    assert.equal(result.ok, false, 'Invalid amount: ' + String(amount));
    assert.deepEqual(db, customerDatabase());
  });
});
