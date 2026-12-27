var test = require('node:test');
var assert = require('node:assert').strict;
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006',
    price: 640, stock: stock, reserved: reserved
  };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

function counts(p) {
  return { stock: p.stock, reserved: p.reserved };
}

test('CURRENT BEHAVIOUR: accepts the last unit', function () {
  var p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: rejects two when one is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: accepts zero when one is sellable', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('CURRENT BEHAVIOUR: accepts only the unreserved unit of four', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: rejects repeated lines exceeding sellable stock', function () {
  var p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock', function () {
  var p = product(8, 3);
  var order = { id: 101, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  var db = { products: [p], orders: [] };
  assert.deepEqual(counts(p), { stock: 8, reserved: 3 });
  assert.equal(inventory.check(db.products, order.items).ok, true);
  inventory.reserve(db.products, order.items);
  db.orders.push(order);
  assert.deepEqual(counts(p), { stock: 6, reserved: 3 });

  assert.equal(orders.cancel(db, order.id, 'Customer request').ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(p), { stock: 8, reserved: 3 });
});

test('Sell the full unreserved quantity and reject any further sale', function () {
  var p = product(4, 3);
  var items = [line(p, 1)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  assert.equal(inventory.check([p], items).ok, false);
});

test('Repeated lines share one sellable limit', function () {
  var p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.deepEqual(counts(p), { stock: 6, reserved: 3 });
});

test('Cancellation restores every line exactly once and preserves reservations', function () {
  var rice = product(8, 3);
  var dal = { id: 2, sku: 'GRN-002', name: 'Dal', hsn: '0713', price: 165, stock: 5, reserved: 1 };
  var items = [line(rice, 2), line(dal, 3), line(rice, 1)];
  var order = { id: 102, status: 'pending', paymentMode: 'cash', items: items };
  var db = { products: [rice, dal], orders: [order] };
  var before = db.products.map(counts);
  inventory.reserve(db.products, items);
  assert.deepEqual(db.products.map(counts), [{ stock: 5, reserved: 3 }, { stock: 2, reserved: 1 }]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products.map(counts), before);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products.map(counts), before);
});
