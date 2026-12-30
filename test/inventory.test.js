var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function line(qty) {
  return { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 100, qty };
}

function allowed(stock, reserved, qty) {
  var product = { id: 1, stock, reserved };
  assert.equal(inventory.getSellableStock(product), 1);
  return inventory.check([product], [line(qty)]).ok;
}

test('Last unit allowed', function () {
  assert.equal(allowed(1, 0, 1), true);
});

test('CURRENT BEHAVIOUR: two exceed one', function () {
  assert.equal(allowed(1, 0, 2), false);
});

test('CURRENT BEHAVIOUR: zero passes stock check', function () {
  assert.equal(allowed(1, 0, 0), true);
});

test('Last unreserved unit allowed', function () {
  assert.equal(allowed(4, 3, 1), true);
  assert.equal(allowed(4, 3, 2), false);
});

test('Cancellation restores stock', function () {
  var product = { id: 1, stock: 6, reserved: 3 };
  var order = { id: 7, status: 'pending', paymentMode: 'cash', items: [line(2)] };
  var db = { products: [product], orders: [order] };
  assert.deepEqual([product.stock, product.reserved], [6, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([product.stock, product.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual([product.stock, product.reserved], [6, 3]);
});

test('Exactly enough across lines', function () {
  var products = [{ id: 1, stock: 6, reserved: 3 }];
  assert.equal(inventory.check(products, [line(3)]).ok, true);
  assert.equal(inventory.check(products, [line(1), line(2)]).ok, true);
});

test('Repeated lines cannot oversell', function () {
  var products = [{ id: 1, stock: 6, reserved: 3 }];
  assert.equal(inventory.check(products, [line(2), line(2)]).ok, false);
});

test('Cancel restores each line once', function () {
  var product = { id: 1, stock: 6, reserved: 3 };
  var order = { id: 8, status: 'pending', items: [line(1), line(2)] };
  var db = { products: [product], orders: [order] };
  inventory.reserve(db.products, order.items);
  assert.equal(product.stock, 3);
  assert.equal(orders.cancel(db, 8).ok, true);
  assert.equal(product.stock, 6);
  assert.equal(orders.cancel(db, 8).ok, false);
  assert.deepEqual([product.stock, product.reserved], [6, 3]);
});
