var test = require('node:test');
var assert = require('node:assert').strict;
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');
var inventory = require('../lib/inventory');

function account(totalSettled) {
  return {
    customers: [{ id: 1, name: 'Test customer', openingBalance: 450,
      totalBilled: 1982.01, totalSettled: totalSettled, balance: 1232.01 }],
    nextSettlementId: 501,
    settlements: []
  };
}

function ids(list) {
  return list.map(function (order) { return order.id; });
}

test('order history sorts across months and years with newest IDs first', function () {
  var db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' },
    { id: 1009, date: '15/03/2022' },
    { id: 1010, date: '01/01/2023' }
  ] };
  var before = JSON.stringify(db);

  assert.deepStrictEqual(ids(orders.list(db)), [1010, 1009, 1008, 1004, 1001]);
  assert.equal(JSON.stringify(db), before, 'Listing must not reorder stored records');
});

test('order filters include both boundaries for ISO and Indian dates', function () {
  var db = { orders: [
    { id: 1, date: '31/12/2021' },
    { id: 2, date: '01/01/2022' },
    { id: 3, date: '30/01/2022' },
    { id: 4, date: '01/02/2022' },
    { id: 5, date: '01/01/2023' }
  ] };

  assert.deepStrictEqual(ids(orders.list(db, { from: '2021-12-31', to: '2022-02-01' })), [4, 3, 2, 1]);
  assert.deepStrictEqual(ids(orders.list(db, { from: '31/12/2021', to: '01/02/2022' })), [4, 3, 2, 1]);
  assert.deepStrictEqual(ids(orders.list(db, { from: '30/01/2022', to: '30/01/2022' })), [3]);
  assert.deepStrictEqual(ids(orders.list(db, { from: '2022-01-01' })), [5, 4, 3, 2]);
  assert.deepStrictEqual(ids(orders.list(db, { to: '2021-12-31' })), [1]);
});

test('Khata adds a string payment numerically and stores a numeric settlement', function () {
  var db = account(1200);
  var result = ledger.recordSettlement(db, 1, '500', 'cash', 'Test payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.id, 501);
  assert.equal(result.settlement.amount, 500);
  assert.equal(result.settlement.mode, 'cash');
  assert.equal(db.nextSettlementId, 502);
  assert.equal(db.settlements.length, 1);
});

test('Khata rounds decimal payments and handles an existing numeric-string total', function () {
  var db = account('1200.10');
  var result = ledger.recordSettlement(db, 1, '0.20', 'upi');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1200.3);
  assert.equal(result.customer.balance, 1231.71);
  assert.equal(result.settlement.amount, 0.2);
});

test('invalid Khata payments leave balances, records and counters untouched', function () {
  ['', '   ', 'abc', 0, -1, '-2', 'Infinity', '1e309', Infinity, -Infinity, NaN, undefined, null].forEach(function (amount) {
    var db = account(1200);
    var before = JSON.stringify(db);
    var result = ledger.recordSettlement(db, 1, amount, 'cash');

    assert.equal(result.ok, false, 'Invalid payment must be rejected: ' + String(amount));
    assert.equal(JSON.stringify(db), before, 'Rejected payments must not mutate the ledger');
  });
});

test('exact sellable stock can be exhausted without consuming reservations', function () {
  var products = [{ id: 1, name: 'Test stock', stock: 4, reserved: 3 }];
  var before = JSON.stringify(products);

  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(JSON.stringify(products), before, 'Checking must not change inventory');
  inventory.reserve(products, [{ id: 1, qty: 1 }]);
  assert.equal(products[0].stock, 3);
  assert.equal(products[0].reserved, 3);
  assert.equal(inventory.getSellableStock(products[0]), 0);
});

test('stock checks aggregate repeated IDs including numeric-string IDs and quantities', function () {
  var products = [{ id: 1, stock: 10, reserved: 3 }, { id: 2, stock: 5, reserved: 0 }];
  var before = JSON.stringify(products);
  var allowed = [{ id: 1, qty: '4' }, { id: '1', qty: '3' }];

  assert.equal(inventory.check(products, [{ id: 1, qty: 4 }, { id: 2, qty: 1 }, { id: '1', qty: 4 }]).ok, false);
  assert.equal(inventory.check(products, allowed).ok, true);
  assert.equal(inventory.check(products, [{ id: 999, qty: 1 }]).ok, false);
  assert.equal(JSON.stringify(products), before);
  inventory.reserve(products, allowed);
  assert.equal(products[0].stock, 3);
  assert.equal(products[0].reserved, 3);
  assert.equal(products[1].stock, 5);
});

test('cancellation restores repeated lines and reverses Khata only once', function () {
  var db = {
    products: [{ id: 1, stock: 3, reserved: 3 }],
    customers: [{ id: 2, openingBalance: 40, totalBilled: 150, totalSettled: 20, balance: 170 }],
    orders: [{ id: 7, status: 'pending', paymentMode: 'khata', customerId: 2,
      total: 100, items: [{ id: 1, qty: 1 }, { id: 1, qty: 1 }] }]
  };
  var result = orders.cancel(db, 7, 'Test cancellation');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Test cancellation');
  assert.equal(db.products[0].stock, 5);
  assert.equal(db.products[0].reserved, 3);
  assert.equal(db.customers[0].totalBilled, 50);
  assert.equal(db.customers[0].balance, 70);
  var afterFirstCancellation = JSON.stringify(db);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.equal(JSON.stringify(db), afterFirstCancellation);
});

test('cancellation supports legacy productId items while preserving reservations', function () {
  var db = {
    products: [{ id: 1, stock: 5, reserved: 1 }],
    orders: [{ id: 8, status: 'completed', paymentMode: 'cash', total: 40,
      items: [{ productId: 1, qty: 2 }] }]
  };

  assert.equal(orders.cancel(db, 8).ok, true);
  assert.equal(db.products[0].stock, 7);
  assert.equal(db.products[0].reserved, 1);
});
