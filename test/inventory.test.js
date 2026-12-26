var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'R-7', name: 'Rice', hsn: '1006', price: 100, stock: stock, reserved: reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

test('Last unit can be sold', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two exceed one', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero passes stock check', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('Last unreserved unit can be sold', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Pending cancellation restores physical stock and preserves reservations', function () {
  var p = product(8, 3);
  var order = { id: 101, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  var db = { products: [p], orders: [order] };
  assert.deepEqual([p.stock, p.reserved], [8, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [8, 3]);
});

test('Exact sellable quantity succeeds, including split lines', function () {
  var p = product(6, 2);
  assert.equal(inventory.check([p], [line(p, 4)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 3)]).ok, true);
});

test('Repeated lines cannot oversell the same product', function () {
  var p = product(6, 2);
  assert.equal(inventory.check([p], [line(p, 3), line(p, 2)]).ok, false);
  assert.deepEqual([p.stock, p.reserved], [6, 2]);
});

test('Cancellation restores all products exactly once', function () {
  var p = product(4, 3);
  var q = product(9, 1);
  q.id = 8;
  q.sku = 'R-8';
  var items = [line(p, 1), line(q, 3), line(q, 2)];
  var db = { products: [p, q], orders: [{ id: 102, status: 'pending', items: items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, q.stock], [3, 4]);
  assert.equal(orders.cancel(db, 102).ok, true);
  assert.deepEqual([p.stock, p.reserved, q.stock, q.reserved], [4, 3, 9, 1]);
  assert.equal(orders.cancel(db, 102).ok, false);
  assert.deepEqual([p.stock, p.reserved, q.stock, q.reserved], [4, 3, 9, 1]);
});
