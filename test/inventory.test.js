var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 50, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function levels(p) {
  return [p.stock, p.reserved];
}

test('accepts the last unit', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: rejects two when one is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: check accepts zero when one is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('accepts the last unreserved unit', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('pending cancellation restores physical stock', function () {
  var p = product(8, 3);
  var order = { id: 12, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  var db = { products: [p], orders: [order] };
  assert.deepEqual(levels(p), [8, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(levels(p), [6, 3]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(levels(p), [8, 3]);
});

test('allows duplicate lines totaling exactly sellable stock', function () {
  var p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
});

test('rejects duplicate lines exceeding sellable stock', function () {
  var p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('allows the full sellable quantity and protects reservations', function () {
  var p = product(6, 3);
  var items = [line(p, 3)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual(levels(p), [3, 3]);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, false);
});

test('cancellation restores duplicate lines exactly once', function () {
  var p = product(6, 3);
  var order = { id: 13, status: 'completed', items: [line(p, 1), line(p, 2)] };
  var db = { products: [p], orders: [order] };
  inventory.reserve(db.products, order.items);
  assert.deepEqual(levels(p), [3, 3]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(levels(p), [6, 3]);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(levels(p), [6, 3]);
});
