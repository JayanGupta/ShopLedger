var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'R7', name: 'Rice', hsn: '1006', price: 80, stock: stock, reserved: reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

test('Accepts the last unit', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: rejects two when one is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero passes the stock check', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('Four in stock and three reserved allows exactly one', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Cancelling restores physical stock and preserves reservations', function () {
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

test('Selling all available units protects reservations', function () {
  var p = product(6, 3);
  var items = [line(p, 3)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, false);
});

test('Repeated lines cannot exceed their combined sellable limit', function () {
  var p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, -1), line(p, 4)]).ok, false);
});

test('Cancellation restores each product exactly once', function () {
  var rice = product(8, 3);
  var tea = { id: 8, sku: 'T8', name: 'Tea', hsn: '0902', price: 90, stock: 5, reserved: 1 };
  var items = [line(rice, 2), line(tea, 1), line(rice, 1)];
  var db = { products: [rice, tea], orders: [{ id: 102, status: 'pending', items: items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([rice.stock, tea.stock], [5, 4]);
  assert.equal(orders.cancel(db, 102).ok, true);
  assert.deepEqual([rice.stock, tea.stock], [8, 5]);
  assert.equal(orders.cancel(db, 102).ok, false);
  assert.deepEqual([rice.stock, tea.stock, rice.reserved, tea.reserved], [8, 5, 3, 1]);
});
