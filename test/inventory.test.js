const { test } = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function line(qty) {
  return { id: 7, sku: 'R7', name: 'Rice', hsn: '1006', price: 80, qty };
}

function product(stock, reserved) {
  return { id: 7, name: 'Rice', stock, reserved };
}

test('Last unit accepted', () => {
  assert.equal(inventory.check([product(1, 0)], [line(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: excess rejected', () => {
  assert.equal(inventory.check([product(1, 0)], [line(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero quantity passes stock check', () => {
  assert.equal(inventory.check([product(1, 0)], [line(0)]).ok, true);
});

test('Last unreserved unit accepted', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(1)]).ok, true);
  assert.equal(inventory.check([p], [line(2)]).ok, false);
});

test('Cancellation restores physical stock and preserves reservations', () => {
  const p = product(7, 3);
  const order = { id: 12, status: 'pending', items: [line(2)] };
  const db = { products: [p], orders: [order] };
  const snapshot = () => [p.stock, p.reserved];
  assert.deepEqual(snapshot(), [7, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(snapshot(), [5, 3]);
  assert.equal(orders.cancel(db, 12).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(snapshot(), [7, 3]);
});

test('Repeated lines cannot oversell the same product', () => {
  const p = product(6, 3);
  assert.equal(inventory.check([p], [line(2), line(1)]).ok, true);
  assert.equal(inventory.check([p], [line(2), line(2)]).ok, false);
});

test('Sell the exact remainder and restore it only once', () => {
  const p = product(6, 3);
  const order = { id: 8, status: 'pending', items: [line(3)] };
  const db = { products: [p], orders: [order] };
  assert.equal(inventory.check(db.products, order.items).ok, true);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(inventory.check(db.products, [line(1)]).ok, false);
  assert.equal(orders.cancel(db, 8).ok, true);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  assert.equal(orders.cancel(db, 8).ok, false);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});
