var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 80,
    stock: stock, reserved: reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

function counts(p) {
  return [p.stock, p.reserved];
}

test('Selling all available units leaves only wholesale reservations', function () {
  var p = product(7, 3);
  var items = [line(p, 4)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual(counts(p), [3, 3]);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, false);
});

test('Repeated lines can exhaust but never exceed sellable stock', function () {
  var p = product(7, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 3), line(p, 2)]).ok, false);
  assert.deepEqual(counts(p), [7, 3]);
});

test('Cancellation restores every product exactly once', function () {
  var a = product(7, 3);
  var b = { id: 2, sku: 'TEA-2', name: 'Tea', hsn: '0902', price: 60, stock: 4, reserved: 1 };
  var order = { id: 102, status: 'pending', paymentMode: 'cash',
    items: [line(a, 1), line(b, 2), line(a, 2)] };
  var db = { products: [a, b], orders: [order] };
  inventory.reserve(db.products, order.items);
  assert.deepEqual(db.products.map(counts), [[4, 3], [2, 1]]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products.map(counts), [[7, 3], [4, 1]]);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products.map(counts), [[7, 3], [4, 1]]);
});

test('One of one is accepted', function () {
  var p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two of one is rejected', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero of one passes the stock check', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('Four stocked and three reserved allows just one unit', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Pending cancellation restores physical stock and preserves reservations', function () {
  var p = product(8, 3);
  var order = { id: 101, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  var db = { products: [p], orders: [order] };
  assert.deepEqual(counts(p), [8, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(p), [6, 3]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(p), [8, 3]);
});
