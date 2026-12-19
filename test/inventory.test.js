var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function line(qty) {
  return { id: 1, sku: 'R-1', name: 'Rice', hsn: '1006', price: 90, qty: qty };
}

function available(stock, reserved, qty) {
  return inventory.check([{ id: 1, stock: stock, reserved: reserved }], [line(qty)]).ok;
}

test('CURRENT BEHAVIOUR: last unit', function () {
  assert.equal(available(1, 0, 1), true);
});

test('CURRENT BEHAVIOUR: excess quantity', function () {
  assert.equal(available(1, 0, 2), false);
  assert.equal(available(4, 3, 2), false);
});

test('CURRENT BEHAVIOUR: zero quantity', function () {
  assert.equal(available(1, 0, 0), false);
});

test('CURRENT BEHAVIOUR: reserved stock', function () {
  assert.equal(available(4, 3, 1), true);
});

function pending() {
  return {
    products: [{ id: 1, stock: 6, reserved: 3 }],
    orders: [{ id: 10, status: 'pending', items: [line(2)] }]
  };
}

test('CURRENT BEHAVIOUR: pending cancellation', function () {
  var db = pending();
  var p = db.products[0];
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});

test('regression: last sellable units return exactly once', function () {
  var db = pending();
  var items = [line(3)];
  db.orders[0].items = items;
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.equal(db.products[0].stock, 3);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.equal(db.products[0].stock, 6);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.equal(db.products[0].stock, 6);
  assert.equal(db.products[0].reserved, 3);
});

test('regression: repeated lines cannot exceed sellable stock', function () {
  assert.equal(inventory.check(pending().products, [line(2), line(2)]).ok, false);
});
