var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');
var inventory = require('../lib/inventory');

test('order history sorts and filters across months and years', function () {
  var db = { orders: [
    { id: 1001, date: '28/12/2021' },
    { id: 1004, date: '30/01/2022' },
    { id: 1008, date: '15/03/2022' },
    { id: 1009, date: '15/03/2022' }
  ] };
  assert.deepEqual(orders.list(db).map(function (o) { return o.id; }), [1009, 1008, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-03-15' })
    .map(function (o) { return o.id; }), [1009, 1008, 1004]);
  assert.deepEqual(orders.list(db, { from: '30/01/2022', to: '30/01/2022' })
    .map(function (o) { return o.id; }), [1004]);
});

test('Khata adds numeric settlement amounts and rejects invalid amounts', function () {
  var db = { customers: [{ id: 1, openingBalance: 0, totalBilled: 2432.01, totalSettled: 1200 }],
    nextSettlementId: 1, settlements: [] };
  var result = ledger.recordSettlement(db, 1, '500', 'cash');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  ['', 'abc', -1, 0, Infinity].forEach(function (amount) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  });
  assert.equal(db.settlements.length, 1);
});

test('sellable stock can be exhausted without consuming reserved units', function () {
  var products = [{ id: 1, stock: 4, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]).ok, false);
  inventory.reserve(products, [{ id: 1, qty: 1 }]);
  assert.equal(products[0].stock, 3);
  assert.equal(products[0].reserved, 3);
});

test('cancelling restores physical stock and reverses Khata once', function () {
  var db = {
    products: [{ id: 1, stock: 3, reserved: 3 }],
    customers: [{ id: 2, openingBalance: 0, totalBilled: 100, totalSettled: 0 }],
    orders: [{ id: 7, status: 'pending', paymentMode: 'khata', customerId: 2,
      total: 100, items: [{ id: 1, qty: 1 }] }]
  };
  assert.equal(orders.cancel(db, 7, 'test').ok, true);
  assert.equal(db.products[0].stock, 4);
  assert.equal(db.products[0].reserved, 3);
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.equal(db.products[0].stock, 4);
});
