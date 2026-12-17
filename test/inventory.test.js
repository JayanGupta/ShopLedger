var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'R7', name: 'Rice', hsn: '1006', price: 50, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('last unit allowed', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('two units exceed one sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero passes check', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('four stock and three reserved allows one', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('pending cancellation restores physical stock', function () {
  var p = product(6, 3);
  var items = [line(p, 2)];
  var db = { products: [p], orders: [] };
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  db.orders.push({ id: 10, status: 'pending', paymentMode: 'cash', items });
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});

test('split lines can buy exactly the sellable quantity', function () {
  var p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 3)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
});

test('split lines cannot oversell', function () {
  var p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('cancellation restores each item exactly once', function () {
  var p = product(6, 3);
  var q = { ...product(5, 1), id: 8, sku: 'R8' };
  var items = [line(p, 1), line(q, 2), line(p, 1)];
  var db = { products: [p, q], orders: [{ id: 11, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, q.stock], [4, 3]);
  assert.equal(orders.cancel(db, 11).ok, true);
  assert.equal(orders.cancel(db, 11).ok, false);
  assert.deepEqual([p.stock, p.reserved, q.stock, q.reserved], [6, 3, 5, 1]);
});
