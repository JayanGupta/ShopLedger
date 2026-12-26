var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'R-7', name: 'Rice', hsn: '1006', price: 80, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function counts(p) {
  return [p.stock, p.reserved];
}

test('Last unit can be sold', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two exceed one', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero passes with one available', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('Only the last unreserved unit can be sold', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Cancellation restores physical stock and preserves reservations', function () {
  var p = product(6, 3);
  var order = { id: 101, status: 'pending', items: [line(p, 2)] };
  var db = { products: [p], orders: [order] };
  assert.deepEqual(counts(p), [6, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(p), [4, 3]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(p), [6, 3]);
});

test('Repeated lines may use exactly the sellable stock', function () {
  var p = product(7, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 3)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, true);
});

test('Selling all available units then cancelling twice restores stock once', function () {
  var p = product(4, 3);
  var order = { id: 102, status: 'pending', items: [line(p, 1)] };
  var db = { products: [p], orders: [order] };
  assert.equal(inventory.check(db.products, order.items).ok, true);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(p), [3, 3]);
  assert.equal(inventory.check(db.products, order.items).ok, false);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(counts(p), [4, 3]);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(counts(p), [4, 3]);
});
