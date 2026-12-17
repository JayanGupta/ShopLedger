var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'R7', name: 'Rice', hsn: '1006', price: 80, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function counts(p) {
  return [p.stock, p.reserved];
}

test('Allow the last unit', () => {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two requested with one left', () => {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Reject zero quantity', () => {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, false);
});

test('Allow one with four physical and three reserved', () => {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Stock returns after pending order cancellation', () => {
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

test('Exact sellable quantity is allowed across split lines', () => {
  var p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 3)]).ok, true);
});

test('Reject duplicate lines exceeding sellable stock', () => {
  var p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.deepEqual(counts(p), [6, 3]);
});

test('Cancellation restores every line exactly once', () => {
  var p = product(6, 3);
  var other = { ...product(2, 0), id: 8, sku: 'R8' };
  var items = [line(p, 1), line(other, 2), line(p, 2)];
  var db = { products: [p, other], orders: [{ id: 102, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual(db.products.map(counts), [[3, 3], [0, 0]]);
  assert.equal(orders.cancel(db, 102).ok, true);
  assert.deepEqual(db.products.map(counts), [[6, 3], [2, 0]]);
  assert.equal(orders.cancel(db, 102).ok, false);
  assert.deepEqual(db.products.map(counts), [[6, 3], [2, 0]]);
});
