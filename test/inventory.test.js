'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('DRY-001 can sell its last jar but cannot sell two', function () {
  var ghee = { id: 1, sku: 'DRY-001', stock: 1, reserved: 0 };
  assert.equal(inventory.check([ghee], [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check([ghee], [{ id: 1, qty: 2 }]).ok, false);
});

test('SPC-001 can sell the one packet outside wholesale reservations', function () {
  var chilli = { id: 2, sku: 'SPC-001', stock: 4, reserved: 3 };
  assert.equal(inventory.getSellableStock(chilli), 1);
  assert.equal(inventory.check([chilli], [{ id: 2, qty: 1 }]).ok, true);
  assert.equal(inventory.check([chilli], [{ id: 2, qty: 2 }]).ok, false);
});

test('check accepts quantities below or equal to a multi-unit limit', function () {
  var products = [{ id: 1, stock: 10, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 6 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 7 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 8 }]).ok, false);
});

test('check rejects unknown, depleted and fully reserved stock', function () {
  var products = [
    { id: 1, stock: 0 },
    { id: 2, stock: 3, reserved: 3 },
    { id: 3, stock: 1, reserved: 2 }
  ];
  [1, 2, 3, 4].forEach(function (id) {
    assert.equal(inventory.check(products, [{ id: id, qty: 1 }]).ok, false);
  });
});

test('repeated lines for one product share its sellable limit', function () {
  var products = [{ id: 1, stock: 4, reserved: 2 }];
  var items = [{ id: 1, qty: 1 }, { id: 1, qty: 1 }];
  assert.equal(inventory.check(products, items).ok, true);
  items.push({ id: 1, qty: 1 });
  assert.equal(inventory.check(products, items).ok, false);
});

test('cancelling pending order #1007 restores both products exactly once', function () {
  var items = [{ id: 1, qty: 2 }, { id: 2, qty: 2 }];
  var order = { id: 1007, status: 'pending', paymentMode: 'cash', items: items };
  var db = {
    products: [
      { id: 1, name: 'Ghee', stock: 3, reserved: 0 },
      { id: 2, name: 'Sunflower oil', stock: 6, reserved: 3 }
    ],
    orders: [order]
  };
  var before = db.products.map(function (p) { return Object.assign({}, p); });

  inventory.reserve(db.products, items);
  assert.equal(db.products[0].stock, 1);
  assert.equal(db.products[1].stock, 4);

  assert.equal(orders.cancel(db, 1007, 'Test cancellation').ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(db.products, before);
  assert.equal(orders.cancel(db, 1007, 'Repeated cancellation').ok, false);
  assert.deepEqual(db.products, before);
});

test('Khata cancellation restores stock and reverses the debit only once', function () {
  var db = {
    products: [{ id: 1, stock: 0, reserved: 0 }],
    customers: [{ id: 2, totalBilled: 500, totalSettled: 50, balance: 450 }],
    orders: [{
      id: 1008, status: 'completed', paymentMode: 'khata', customerId: 2,
      items: [{ id: 1, qty: 1 }], total: 100
    }]
  };
  assert.equal(orders.cancel(db, 1008).ok, true);
  assert.equal(orders.cancel(db, 1008).ok, false);
  assert.equal(db.products[0].stock, 1);
  assert.equal(db.customers[0].totalBilled, 400);
  assert.equal(db.customers[0].balance, 350);
});
