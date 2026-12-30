var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function account() {
  return {
    customers: [{ id: 1, name: 'Meera Joshi', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: 1200, balance: 1232.01 }],
    settlements: [],
    nextSettlementId: 501
  };
}

function history(values, filters) {
  var db = { orders: values.map(function (date, index) {
    return { id: index + 1, date: date };
  }) };
  return orders.list(db, filters).map(function (o) { return o.id; });
}

test('search, status and single-day bounds combine without changing stored orders', function () {
  var db = { orders: [
    { id: 1, date: '05/01/2022', coupon: 'SAVE10' },
    { id: 2, date: '05/01/2022', coupon: 'SAVE10', status: 'pending' },
    { id: 3, date: '06/01/2022', customer: 'Meera' }
  ] };
  var original = structuredClone(db);
  assert.deepEqual(orders.list(db, { from: '2022-01-05', to: '05/01/2022',
    status: 'completed', search: 'save' }), [db.orders[0]]);
  assert.deepEqual(orders.list(db, { search: 'MEERA' }), [db.orders[2]]);
  orders.list(db);
  assert.deepEqual(db, original);
});

test('fiscal year still starts in April for either input format', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('numeric settlement retains the entry fields, defaults and running totals', function () {
  var db = account();
  var r = ledger.recordSettlement(db, '1', 500);
  assert.equal(r.ok, true);
  assert.deepEqual([r.customer.totalSettled, r.customer.balance], [1700, 732.01]);
  assert.deepEqual(db.settlements, [{ id: 501, customerId: 1, customerName: 'Meera Joshi',
    date: r.settlement.date, amount: 500, mode: 'upi', note: 'Khata settlement' }]);
  assert.match(r.settlement.date, /^\d{2}\/\d{2}\/\d{4}$/);
});

test('exact payment clears the balance and overpayment creates credit', function () {
  assert.equal(ledger.recordSettlement(account(), 1, 1232.01).customer.balance, 0);
  assert.equal(ledger.recordSettlement(account(), 1, 1300).customer.balance, -67.99);
});

test('unknown account, zero, negative and empty payments leave the ledger untouched', function () {
  var db = account();
  assert.equal(ledger.recordSettlement(db, 99, 1).ok, false);
  [0, '0', -1, '-1', '', '  ', null, undefined].forEach(function (value) {
    assert.equal(ledger.recordSettlement(db, 1, value).ok, false);
  });
  assert.deepEqual(db, account());
});

var register = ['28/12/2021', '05/01/2022', '14/01/2022', '30/01/2022',
  '02/02/2022', '18/02/2022', '04/03/2022', '15/03/2022'];

test('order history sorts across months and years with the latest day first', function () {
  assert.deepEqual(history(register), [8, 7, 6, 5, 4, 3, 2, 1]);
});

test('range includes both endpoints across months and years', function () {
  assert.deepEqual(history(register, { from: '2022-01-30', to: '2022-03-04' }), [7, 6, 5, 4]);
  assert.deepEqual(history(register, { from: '28/12/2021', to: '2022-01-05' }), [2, 1]);
  assert.deepEqual(history(register, { from: '2022-03-15', to: '2022-01-30' }), []);
});

test('one-sided bounds include only known dates on the correct side', function () {
  assert.deepEqual(history(register, { from: '2022-03-01' }), [8, 7]);
  assert.deepEqual(history(register, { to: '2022-01-05' }), [2, 1]);
});

test('same day uses descending order ID regardless of input order or date format', function () {
  var db = { orders: [{ id: 4, date: '2024-02-29' }, { id: 2, date: '29/02/2024' }] };
  assert.deepEqual(orders.list(db, { from: '2024-02-29', to: '2024-02-29' }), db.orders.slice());
  assert.deepEqual(history(['29/02/2024', '29/02/2024']), [2, 1]);
});

test('calendar validation handles leap days, century years and impossible dates', function () {
  var days = ['29/02/2000', '29/02/1900', '29/02/2023', '31/04/2024',
    '2024-02-29', '00/12/2024', '2024-13-01', null, 'x'];
  assert.deepEqual(history(days, { from: '1900-01-01' }), [5, 1]);
  assert.deepEqual(history(['bad', '01/01/2024', '31/12/2023']), [2, 3, 1]);
  assert.deepEqual(history(days, { to: '2024-12-31' }), [5, 1]);
});

test('invalid bounds never broaden the query', function () {
  assert.deepEqual(history(register, { to: 'invalid' }), []);
  assert.deepEqual(history(register, { from: '2023-02-29' }), []);
  assert.deepEqual(history(register, { to: '31/04/2024' }), []);
});

test('string payment from Meera’s form updates both stored and displayed balances', function () {
  var db = account();
  var r = ledger.recordSettlement(db, '1', '500', 'cash', 'office');
  assert.deepEqual([r.customer.totalSettled, r.customer.balance], [1700, 732.01]);
  assert.equal(ledger.listCustomers(db)[0].balance, 732.01);
  assert.deepEqual([r.settlement.amount, r.settlement.mode, r.settlement.note], [500, 'cash', 'office']);
});

test('consecutive decimal settlements use numeric totals and newest entries first', function () {
  var db = account();
  db.customers[0].totalSettled = '1200.00';
  [' 10.25 ', 0.1, '.20'].forEach(function (v) {
    assert.equal(ledger.recordSettlement(db, 1, v).ok, true);
  });
  assert.deepEqual(db.settlements.map(function (s) { return [s.id, s.amount]; }),
    [[503, 0.2], [502, 0.1], [501, 10.25]]);
  assert.deepEqual([db.customers[0].totalSettled, db.customers[0].balance], [1210.55, 1221.46]);
});

test('round half a paisa up once and use the same amount for entry and totals', function () {
  [1.005, '1.005'].forEach(function (v) {
    var r = ledger.recordSettlement(account(), 1, v);
    assert.deepEqual([r.settlement.amount, r.customer.totalSettled, r.customer.balance],
      [1.01, 1201.01, 1231]);
  });
});

test('repeated numeric paise payments do not accumulate floating point drift', function () {
  var db = account();
  for (var i = 0; i < 100; i++) ledger.recordSettlement(db, 1, 0.01);
  assert.equal(db.customers[0].totalSettled, 1201);
  assert.equal(db.customers[0].balance, 1231.01);
});

test('malformed, non-finite, unsafe and rounded-zero payments have no side effects', function () {
  ['abc', '5xyz', '1e2', '0x10', '1,000', 'Infinity', 'NaN', true, [500], {},
    NaN, Infinity, Number.MAX_SAFE_INTEGER, '0.004', 0.001].forEach(function (v) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, v).ok, false, String(v));
    assert.deepEqual(db, account());
  });
});
