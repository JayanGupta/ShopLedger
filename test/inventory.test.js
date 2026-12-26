var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'R-7', name: 'Rice', hsn: '1006', price: 60, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('allows the last unit', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('rejects two when one is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: accepts zero when one is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('allows one with three of four reserved', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('pending cancellation restores stock and preserves reservations', function () {
  var p = product(6, 2);
  var items = [line(p, 3)];
  var db = { products: [p], orders: [] };
  function counts() {
    return [p.stock, p.reserved];
  }

  assert.deepEqual(counts(), [6, 2]);
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(), [3, 2]);
  db.orders.push({ id: 42, status: 'pending', paymentMode: 'cash', items });
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(counts(), [6, 2]);
});

test('allows exact combined quantity and rejects excess across lines', function () {
  var p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('selling the last unit and cancelling twice restores stock once', function () {
  var p = product(4, 3);
  var items = [line(p, 1)];
  var db = { products: [p], orders: [{ id: 8, status: 'completed', items }] };
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.equal(p.stock, 3);
  assert.equal(orders.cancel(db, 8).ok, true);
  assert.equal(p.stock, 4);
  assert.equal(orders.cancel(db, 8).ok, false);
  assert.equal(p.stock, 4);
  assert.equal(p.reserved, 3);
});
