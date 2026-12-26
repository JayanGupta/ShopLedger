var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');
var inventory = require('../lib/inventory');

var history = { orders: [
  { id: 1001, date: '28/12/2021' },
  { id: 1004, date: '30/01/2022' },
  { id: 1008, date: '15/03/2022' }
] };

function ids(filters) {
  return orders.list(history, filters).map(order => order.id);
}

function account() {
  return {
    customers: [{ id: 1, openingBalance: 450, totalBilled: 1982.01, totalSettled: 1200 }],
    settlements: [], nextSettlementId: 1
  };
}

function products() {
  return [
    { id: 6, sku: 'DRY-001', stock: 1, reserved: 0 },
    { id: 11, sku: 'SPC-001', stock: 4, reserved: 3 },
    { id: 4, sku: 'OIL-001', stock: 22, reserved: 4 }
  ];
}

function pending() {
  var db = account();
  db.products = products();
  db.orders = [{
    id: 1007, status: 'pending', paymentMode: 'khata', customerId: 1, total: 1407,
    items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }]
  }];
  return db;
}

test('history spans year boundaries and includes both date-picker endpoints', function () {
  assert.deepEqual(ids({ from: '2021-12-28', to: '2022-03-15' }), [1008, 1004, 1001]);
  assert.deepEqual(ids({ from: '30/01/2022' }), [1008, 1004]);
  assert.deepEqual(ids({ to: '2022-01-30' }), [1004, 1001]);
});

test('same-day orders use descending IDs and preserve search and status filters', function () {
  var db = { orders: [1, 2, 3, 4].map(id => ({
    id, date: '01/04/2022', customer: id === 3 ? 'Other' : 'Shop',
    status: id === 4 ? 'pending' : 'completed'
  })) };
  var list = orders.list(db, { status: 'completed', search: 'shop', from: '2022-04-01' });
  assert.deepEqual(list.map(order => order.id), [2, 1]);
});

test('fiscal year still changes in April for both supported date formats', function () {
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('settlements add decimal strings and numbers at paise precision', function () {
  var db = account();
  ledger.recordSettlement(db, 1, '500.10');
  var result = ledger.recordSettlement(db, 1, 0.20);
  assert.equal(result.customer.totalSettled, 1700.30);
  assert.equal(result.customer.balance, 731.71);
  assert.deepEqual(db.settlements.map(s => s.amount), [0.20, 500.10]);
});

test('invalid payments leave the ledger and settlement counter untouched', function () {
  for (var amount of ['abc', '', ' ', '0x10', 'Infinity', Infinity, NaN, 0, -1, true, [5], null]) {
    var db = account();
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
    assert.deepEqual(db, account());
  }
});

test('combined demand can exhaust stock but cannot consume reservations', function () {
  var stock = products();
  var items = [{ id: 4, qty: 10 }, { id: 4, qty: 8 }];
  assert.equal(inventory.check(stock, items.concat({ id: 4, qty: 1 })).ok, false);
  assert.equal(inventory.check(stock, items).ok, true);
  inventory.reserve(stock, items);
  assert.equal(stock[2].stock, 4);
  assert.equal(inventory.check(stock, [{ id: 4, qty: 1 }]).ok, false);
});

test('a sale and cancellation restore stock and reverse Khata exactly once', function () {
  var db = pending();
  db.orders[0].items[0].qty = 1;
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 1007, 'Duplicate').ok, true);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.equal(db.orders[0].cancelReason, 'Duplicate');
  assert.equal(db.customers[0].totalBilled, 575.01);
  assert.deepEqual(db.products, products());
});

test('history lists newest dates first', function () {
  assert.deepEqual(ids(), [1008, 1004, 1001]);
});

test('January through March excludes December', function () {
  assert.deepEqual(ids({ from: '2022-01-01', to: '2022-03-31' }), [1008, 1004]);
});

test('text payment of 500 reduces balance by 500', function () {
  var result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
});

test('last sellable units are available', function () {
  for (var id of [6, 11]) {
    assert.equal(inventory.check(products(), [{ id, qty: 1 }]).ok, true);
  }
});

test('cancellation restores both physical quantities', function () {
  var db = pending();
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(db.products.map(p => p.stock), [3, 4, 24]);
});
