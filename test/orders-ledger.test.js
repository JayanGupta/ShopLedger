var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');
var reports = require('../lib/reports');

function listedDates(filters) {
  var db = {
    orders: [
      { date: '28/12/2021' },
      { date: '15/03/2022' },
      { date: '30/01/2022' }
    ]
  };
  return orders.list(db, filters).map(function (order) { return order.date; });
}

function khata() {
  return {
    customers: [{
      id: 1, name: 'Meera', openingBalance: 1000, totalBilled: 1432.01,
      totalSettled: 1200, balance: 1232.01
    }],
    settlements: [],
    nextSettlementId: 501
  };
}

function checkPayment(amount, totalSettled, balance, entryAmount) {
  var db = khata();
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, totalSettled);
  assert.equal(db.customers[0].balance, balance);
  assert.equal(db.settlements.length, 1);
  assert.equal(result.settlement, db.settlements[0]);
  assert.equal(result.settlement.amount, entryAmount);
}

function checkRejection(amount) {
  var db = khata();
  var result = ledger.recordSettlement(db, 1, amount);
  assert.equal(result.ok, false);
  assert.ok(result.error);
  assert.deepEqual(db, khata());
}

test('default order is newest first', function () {
  assert.deepEqual(listedDates(), ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('picker from includes January 30 and later orders', function () {
  assert.deepEqual(listedDates({ from: '2022-01-30' }), ['15/03/2022', '30/01/2022']);
});

test('picker to includes January 30 and earlier orders', function () {
  assert.deepEqual(listedDates({ to: '2022-01-30' }), ['30/01/2022', '28/12/2021']);
});

test('January to March picker range includes both endpoints', function () {
  assert.deepEqual(listedDates({ from: '2022-01-30', to: '2022-03-15' }),
    ['15/03/2022', '30/01/2022']);
});

test('normalizeDateKey returns a year-first key for both formats', function () {
  assert.equal(dates.normalizeDateKey(' 15/03/2022 '), '2022-03-15');
  assert.equal(dates.normalizeDateKey(' 2022-03-15 '), '2022-03-15');
});

test('normalizeDateKey returns an empty key for missing input', function () {
  assert.equal(dates.normalizeDateKey(), '');
});

test('numeric 500 leaves Meera owing 732.01', function () {
  checkPayment(500, 1700, 732.01, 500);
});

test('string 500 leaves Meera owing 732.01', function () {
  checkPayment('500', 1700, 732.01, 500);
});

test('zero settlement is rejected without changes', function () {
  checkRejection(0);
});

test('negative settlement is rejected without changes', function () {
  checkRejection(-500);
});

test('non-numeric text is rejected without changes', function () {
  checkRejection('abc');
});

test('cross-year picker range returns both endpoints newest first', function () {
  assert.deepEqual(listedDates({ from: '2021-12-28', to: '2022-03-15' }),
    ['15/03/2022', '30/01/2022', '28/12/2021']);
});

test('successive string and numeric payments accumulate numerically', function () {
  var db = khata();
  ledger.recordSettlement(db, 1, '500');
  ledger.recordSettlement(db, 1, 32.01);
  assert.equal(db.customers[0].balance, 700);
  assert.equal(db.customers[0].totalSettled, 1732.01);
  assert.deepEqual(db.settlements.map(function (s) { return s.amount; }), [32.01, 500]);
});

test('invalid types and non-finite payments leave the ledger intact', function () {
  for (var amount of [true, [500], {}, null, ' ', 'Infinity', Infinity, NaN]) {
    checkRejection(amount);
  }
});

test('fiscal year rolls over in April for stored and picker dates', function () {
  assert.equal(dates.getFiscalYear('31/03/2023'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2023-04-01'), 'FY23-24');
});

test('newer IDs lead within a day when status, search and both dates are combined', function () {
  var db = { orders: [
    { id: 1, date: '01/02/2022', customer: 'Meera' },
    { id: 2, date: '01/02/2022', customer: 'Meera', status: 'cancelled' },
    { id: 3, date: '2022-02-01', customer: 'Meera', status: 'completed' },
    { id: 4, date: '31/01/2022', customer: 'Meera' },
    { id: 5, date: '01/02/2022', customer: 'Walk-in' }
  ] };
  var filtered = orders.list(db, {
    from: '2022-02-01', to: '2022-02-01', status: 'completed', search: 'MEE'
  });
  assert.deepEqual(filtered.map(order => order.id), [3, 1]);
});

test('fractional rupees accumulate to whole paise in the stored balance and receipts', function () {
  var db = khata();
  db.customers[0].totalSettled = '0.10';
  ledger.recordSettlement(db, 1, '0.20');
  assert.equal(db.customers[0].totalSettled, 0.30);
  assert.equal(db.customers[0].balance, 2431.71);
  assert.equal(db.settlements[0].amount, 0.20);
  checkRejection('0.001');
});

test('reconciliation detects an incorrect recorded discount even when GST and total match', function () {
  var db = { orders: [{
    id: 1, items: [{ price: 100, qty: 1, hsn: '1006' }],
    subtotal: 100, discount: 5, tax: 5, total: 105
  }] };
  var report = reports.getGstReconciliation(db);
  assert.equal(report.mismatchCount, 1);
  assert.equal(report.rows[0].matched, false);
  assert.equal(report.rows[0].invoiceDiscount, 0);
});
