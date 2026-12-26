const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function item(qty) {
  return { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, qty };
}

function product(stock, reserved) {
  return { id: 1, name: 'Rice', stock, reserved };
}

test('Last unit accepted', () => {
  assert.equal(inventory.check([product(1, 0)], [item(1)]).ok, true);
});

test('Two exceed one sellable', () => {
  assert.equal(inventory.check([product(1, 0)], [item(2)]).ok, false);
});

test('Zero rejected', () => {
  assert.equal(inventory.check([product(1, 0)], [item(0)]).ok, false);
});

test('Last unreserved unit accepted', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [item(1)]).ok, true);
  assert.equal(inventory.check([p], [item(2)]).ok, false);
});

test('Pending cancellation restores stock', () => {
  const p = product(7, 3);
  const order = { id: 42, status: 'pending', items: [item(2)] };
  const db = { products: [p], orders: [order] };
  assert.deepEqual([p.stock, p.reserved], [7, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([p.stock, p.reserved], [5, 3]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [7, 3]);
});

test('Repeated lines share the sellable limit', () => {
  const p = product(5, 2);
  assert.equal(inventory.check([p], [item(1), item(2)]).ok, true);
  assert.equal(inventory.check([p], [item(2), item(2)]).ok, false);
});

test('Cancellation restores the last unit exactly once', () => {
  const p = product(4, 3);
  const order = { id: 43, status: 'pending', items: [item(1)] };
  const db = { products: [p], orders: [order] };
  inventory.reserve(db.products, order.items);
  assert.equal(inventory.getSellableStock(p), 0);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});
