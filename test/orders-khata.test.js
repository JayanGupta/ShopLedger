var assert = require('node:assert/strict');
var test = require('node:test');

var dates = require('../lib/dates');
var ledger = require('../lib/ledger');
var orders = require('../lib/orders');
var app = require('../server');

function customer(overrides) {
  return Object.assign({
    id: 1,
    name: 'Test Customer',
    creditLimit: 500,
    openingBalance: 100,
    totalBilled: 200,
    totalSettled: 50
  }, overrides || {});
}

test('date keys normalize ISO and Indian dates into validated sortable keys', function () {
  assert.equal(dates.normalizeDateKey('2022-01-02'), '2022-01-02');
  assert.equal(dates.normalizeDateKey('02/01/2022'), '2022-01-02');
  assert.equal(dates.normalizeDateKey('29/02/2024'), '2024-02-29');
  assert.equal(dates.normalizeDateKey('29/02/2023'), '');
  assert.equal(dates.normalizeDateKey('31/13/2022'), '');
  assert.equal(dates.getFiscalYear('31/03/2024'), 'FY23-24');
  assert.equal(dates.getFiscalYear('2024-04-01'), 'FY24-25');
});

test('order history date filters and newest-first sorting are chronological', function () {
  var db = {
    orders: [
      { id: 1, date: '31/12/2021', customer: 'A' },
      { id: 2, date: '01/01/2022', customer: 'B' },
      { id: 3, date: '2022-01-02', customer: 'C' },
      { id: 4, date: '15/06/2020', customer: 'D' }
    ]
  };

  assert.deepEqual(orders.list(db, {}).map(function (order) {
    return order.id;
  }), [3, 2, 1, 4]);

  assert.deepEqual(orders.list(db, {
    from: '2022-01-01',
    to: '2022-01-02'
  }).map(function (order) {
    return order.id;
  }), [3, 2]);

  assert.deepEqual(orders.list(db, { from: 'not-a-date' }), []);
});

test('orders endpoint honors the exact Order History filter query fields', async function () {
  var server = app.listen(0, '127.0.0.1');

  try {
    await new Promise(function (resolve) {
      server.once('listening', resolve);
    });
    var params = new URLSearchParams({
      search: 'Kalyani Foods (Wholesale)',
      status: 'Completed',
      from: '2021-02-18',
      to: '2022-03-15'
    });
    var response = await fetch('http://127.0.0.1:' + server.address().port + '/api/orders?' + params.toString());
    var result = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(result.map(function (order) {
      return order.id;
    }), [1004]);
  } finally {
    await new Promise(function (resolve, reject) {
      server.close(function (error) {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});

test('today uses the India Standard Time calendar date regardless of host timezone', function () {
  var RealDate = global.Date;
  var previousTimezone = process.env.TZ;
  var fixedTimestamp = RealDate.parse('2021-12-31T21:00:00.000Z');

  try {
    process.env.TZ = 'UTC';
    global.Date = function (value) {
      return arguments.length ? new RealDate(value) : new RealDate(fixedTimestamp);
    };
    global.Date.now = function () {
      return fixedTimestamp;
    };
    global.Date.prototype = RealDate.prototype;

    assert.equal(dates.today(), '01/01/2022');
  } finally {
    global.Date = RealDate;
    if (previousTimezone === undefined) delete process.env.TZ;
    else process.env.TZ = previousTimezone;
  }
});

test('customer balances convert persisted numeric strings before arithmetic', function () {
  var db = {
    customers: [customer({
      openingBalance: '100.25',
      totalBilled: '200.50',
      totalSettled: '50.25'
    })]
  };

  var listed = ledger.listCustomers(db)[0];
  assert.equal(listed.balance, 250.5);
  assert.equal(listed.openingBalance, 100.25);
  assert.equal(listed.totalBilled, 200.5);
  assert.equal(listed.totalSettled, 50.25);
});

test('Khata charge checks projected balance and updates string-backed totals', function () {
  var db = {
    customers: [customer({
      creditLimit: 400,
      openingBalance: '100',
      totalBilled: '200',
      totalSettled: '50'
    })]
  };

  var result = ledger.chargeOrderToKhata(db, 1, 99);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalBilled, 299);
  assert.equal(result.customer.balance, 349);

  var rejectedDb = { customers: [customer({ creditLimit: 400 })] };
  var rejected = ledger.chargeOrderToKhata(rejectedDb, 1, 151);
  assert.equal(rejected.ok, false);
  assert.equal(rejectedDb.customers[0].totalBilled, 200);
});

test('zero credit limit uses the displayed 5000 default for enforcement', function () {
  var db = {
    customers: [customer({
      creditLimit: 0,
      openingBalance: 4900,
      totalBilled: 100,
      totalSettled: 0
    })]
  };

  assert.equal(ledger.listCustomers(db)[0].creditLimit, 5000);
  var result = ledger.chargeOrderToKhata(db, 1, 1);
  assert.equal(result.ok, false);
  assert.equal(db.customers[0].totalBilled, 100);
});

test('settlement route string amounts are stored and applied as rounded numbers', function () {
  var db = {
    customers: [customer({
      openingBalance: 100,
      totalBilled: 200,
      totalSettled: 50
    })],
    settlements: [],
    nextSettlementId: 10
  };

  var result = ledger.recordSettlement(db, 1, '12.50', 'upi', 'partial payment');
  assert.equal(result.ok, true);
  assert.equal(result.settlement.amount, 12.5);
  assert.equal(result.customer.totalSettled, 62.5);
  assert.equal(result.customer.balance, 237.5);
  assert.equal(db.settlements[0].amount, 12.5);

  var invalid = ledger.recordSettlement(db, 1, 'not-a-number', 'upi', '');
  assert.equal(invalid.ok, false);
  assert.equal(db.settlements.length, 1);
});

test('reversing a Khata order keeps balance arithmetic numeric', function () {
  var db = {
    customers: [customer({
      openingBalance: '100',
      totalBilled: '200',
      totalSettled: '50'
    })]
  };

  ledger.reverseOrderDebit(db, 1, 80);
  assert.equal(db.customers[0].totalBilled, 120);
  assert.equal(db.customers[0].balance, 170);
});

