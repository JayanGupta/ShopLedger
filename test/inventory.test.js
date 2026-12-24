const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 80, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function counts(p) {
  return [p.stock, p.reserved];
}

test('CURRENT BEHAVIOUR: last unit accepted', function () {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two exceed one', function () {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero passes check', function () {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('CURRENT BEHAVIOUR: four less three allows one', function () {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: pending cancellation restores stock', function () {
  const p = product(6, 2);
  const order = { id: 7, status: 'pending', items: [line(p, 3)] };
  const db = { products: [p], orders: [order] };
  assert.deepEqual(counts(p), [6, 2]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(p), [3, 2]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(p), [6, 2]);
});

test('Exact sellable quantity can be purchased', function () {
  const p = product(4, 3);
  const items = [line(p, 1)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual(counts(p), [3, 3]);
  assert.equal(inventory.check([p], items).ok, false);
});

test('Repeated lines share the sellable limit', function () {
  const p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('Cancellation restores each product exactly once', function () {
  const a = product(8, 2);
  const b = { ...product(5, 1), id: 2, sku: 'R2' };
  const order = { id: 9, status: 'pending', items: [line(a, 2), line(b, 3)] };
  const db = { products: [a, b], orders: [order] };
  inventory.reserve(db.products, order.items);
  assert.deepEqual(db.products.map(counts), [[6, 2], [2, 1]]);
  assert.equal(orders.cancel(db, 9).ok, true);
  assert.deepEqual(db.products.map(counts), [[8, 2], [5, 1]]);
  assert.equal(orders.cancel(db, 9).ok, false);
  assert.deepEqual(db.products.map(counts), [[8, 2], [5, 1]]);
});
