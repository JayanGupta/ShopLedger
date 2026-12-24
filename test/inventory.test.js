var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'R7', name: 'Rice', hsn: '1006', price: 50,
    stock: stock, reserved: reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

test('exact sellable quantity leaves only reserved units', function () {
  var p = product(5, 2);
  var items = [line(p, 3)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual([p.stock, p.reserved], [2, 2]);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, false);
});

test('duplicate lines share one sellable limit', function () {
  var p = product(4, 1);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 1)]).ok, true);
});

test('cancellation restores every line exactly once', function () {
  var p = product(5, 1);
  var items = [line(p, 1), line(p, 2)];
  var db = { products: [p], orders: [{ id: 11, status: 'pending', items: items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [2, 1]);
  assert.equal(orders.cancel(db, 11).ok, true);
  assert.deepEqual([p.stock, p.reserved], [5, 1]);
  assert.equal(orders.cancel(db, 11).ok, false);
  assert.deepEqual([p.stock, p.reserved], [5, 1]);
});

test('last unit is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two requested', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero requested', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('three reserved leaves one sellable', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('pending cancellation restores physical stock', function () {
  var p = product(6, 2);
  var items = [line(p, 3)];
  var db = { products: [p], orders: [] };
  assert.deepEqual([p.stock, p.reserved], [6, 2]);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 2]);
  db.orders.push({ id: 10, status: 'pending', paymentMode: 'cash', items: items });
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [6, 2]);
});
