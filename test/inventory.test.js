const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock = 1, reserved = 0) {
  return { id: 7, sku: 'R7', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

test('Last sellable unit accepted', () => {
  const p = product();
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('Two units exceed one available', () => {
  const p = product();
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Direct check rejects zero', () => {
  const p = product();
  assert.equal(inventory.check([p], [line(p, 0)]).ok, false);
});

test('Three held leave the fourth available', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Cancel restores physical stock and preserves reservations', () => {
  const p = product(7, 3);
  const order = { id: 42, status: 'pending', items: [line(p, 2)] };
  const db = { products: [p], orders: [order] };
  assert.deepEqual([p.stock, p.reserved], [7, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([p.stock, p.reserved], [5, 3]);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [7, 3]);
});

test('Repeated lines can sell exactly the available units but no more', () => {
  const p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('Selling out then cancelling twice restores stock exactly once', () => {
  const p = product(4, 3);
  const order = { id: 12, status: 'pending', items: [line(p, 1)] };
  const db = { products: [p], orders: [order] };
  assert.equal(inventory.check(db.products, order.items).ok, true);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(inventory.check(db.products, order.items).ok, false);
  assert.equal(orders.cancel(db, 12).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 12).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});
