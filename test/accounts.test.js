var test = require('node:test');
var assert = require('node:assert/strict');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function account() {
  return { nextSettlementId: 1, customers: [{
    id: 1, openingBalance: '10.25', totalBilled: '20', totalSettled: '5.25', creditLimit: '30'
  }] };
}

test('stock checks reject empty, unknown and malformed lines without mutation', function () {
  var p = { id: 1, stock: 5, reserved: 1 };
  [[], [null], [{ id: 2, qty: 1 }]].forEach(function (items) {
    assert.equal(inventory.check([p], items).ok, false);
  });
  [0, -1, 1.1, '1x', NaN, Infinity, true, [1], undefined].forEach(function (qty) {
    assert.equal(inventory.check([p], [{ id: 1, qty: qty }]).ok, false);
  });
  assert.equal(p.stock, 5);
});

test('duplicate lines sum against sellable stock and release preserves reservations', function () {
  var p = { id: 1, stock: '5', reserved: 2 };
  var lines = [{ id: '1', qty: '2' }, { id: 1, qty: 1 }];
  assert.equal(inventory.check([p], lines).ok, true);
  assert.equal(inventory.check([p], lines.concat(lines)).ok, false);
  inventory.reserve([p], lines);
  assert.equal(p.stock, 2);
  inventory.release([p], lines);
  assert.equal(p.stock, 5);
  assert.equal(p.reserved, 2);
  assert.equal(inventory.getSellableStock({ stock: 1, reserved: 3 }), 0);
});

test('calendar validation rejects rollover and handles fiscal year boundary', function () {
  ['31/04/2022', '2023-02-29', '00/10/2024', 'bad', null, '2024-13-01'].forEach(function (s) {
    assert.equal(dates.normalizeDateKey(s), '');
    assert.equal(dates.getFiscalYear(s), '');
  });
  assert.equal(dates.normalizeDateKey(' 29/2/2024 '), '2024-02-29');
  assert.equal(dates.getFiscalYear('2024-03-31'), 'FY23-24');
  assert.equal(dates.getFiscalYear('01/04/2024'), 'FY24-25');
});

test('one-sided ranges omit invalid dates and newest ID wins date ties', function () {
  var db = { orders: [
    { id: 1, date: 'bad' }, { id: 2, date: '31/12/2023' },
    { id: 3, date: '01/01/2024' }, { id: 4, date: '2024-01-01', status: 'pending', customer: 'Lee' }
  ] };
  function ids(filters) {
    return orders.list(db, filters).map(function (o) { return o.id; });
  }
  assert.deepEqual(ids(), [4, 3, 2, 1]);
  assert.deepEqual(ids({ to: '31/12/2023' }), [2]);
  assert.deepEqual(ids({ from: '2024-01-01' }), [4, 3]);
  assert.deepEqual(ids({ status: 'pending', search: 'LEE' }), [4]);
  assert.deepEqual(ids({ from: 'bad' }), []);
  assert.equal(db.orders[0].id, 1);
});

test('numeric string balances charge up to limit and reverse cleanly', function () {
  var db = account();
  assert.equal(ledger.listCustomers(db)[0].balance, 25);
  assert.equal(ledger.chargeOrderToKhata(db, 1, '5').customer.balance, 30);
  assert.equal(ledger.chargeOrderToKhata(db, 1, 0.01).ok, false);
  assert.equal(db.customers[0].totalBilled, 25);
  ledger.reverseOrderDebit(db, 1, '5');
  assert.equal(db.customers[0].balance, 25);
  db.customers[0].creditLimit = 0;
  assert.equal(ledger.chargeOrderToKhata(db, 1, 1).ok, false);
});

test('settlements use the same rounded payment in history and balance', function () {
  var db = account();
  var result = ledger.recordSettlement(db, '1', ' 1.005 ');
  assert.equal(result.settlement.amount, 1.01);
  assert.equal(result.customer.totalSettled, 6.26);
  assert.equal(result.customer.balance, 23.99);
  ledger.recordSettlement(db, 1, '.99');
  assert.equal(db.customers[0].balance, 23);
  assert.deepEqual(db.settlements.map(function (s) { return s.id; }), [2, 1]);
});

test('invalid ledger writes preserve balances, counters and history', function () {
  var db = account();
  [true, [1], {}, '', ' ', '0x10', '10x', -1, NaN, Infinity, 1e300].forEach(function (v) {
    assert.equal(ledger.recordSettlement(db, 1, v).ok, false);
    assert.equal(ledger.chargeOrderToKhata(db, 1, v).ok, false);
  });
  assert.equal(ledger.recordSettlement(db, 1, 0).ok, false);
  assert.equal(ledger.recordSettlement(db, 1, '0.001').ok, false);
  assert.equal(ledger.recordSettlement(db, 99, 5).ok, false);
  assert.deepEqual(db, account());
});
