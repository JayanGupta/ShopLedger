const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'R-1', name: 'Rice', hsn: '1006', price: 80, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

test('one remaining unit can be sold', () => {
  const rice = product(1, 0);
  assert.equal(inventory.check([rice], [line(rice, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two units exceed one available', () => {
  const rice = product(1, 0);
  assert.equal(inventory.check([rice], [line(rice, 2)]).ok, false);
});

test('zero fails the direct stock check', () => {
  const rice = product(1, 0);
  assert.equal(inventory.check([rice], [line(rice, 0)]).ok, false);
});

test('four in stock with three reserved allows exactly one unit', () => {
  const rice = product(4, 3);
  assert.equal(inventory.getSellableStock(rice), 1);
  assert.equal(inventory.check([rice], [line(rice, 1)]).ok, true);
  assert.equal(inventory.check([rice], [line(rice, 2)]).ok, false);
});

test('cancelling a pending order restores physical stock', () => {
  const rice = product(6, 3);
  const order = { id: 101, status: 'pending', items: [line(rice, 2)] };
  const db = { products: [rice], orders: [order] };
  assert.deepEqual([rice.stock, rice.reserved], [6, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([rice.stock, rice.reserved], [4, 3]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual([rice.stock, rice.reserved], [6, 3]);
});

test('the last sellable unit can be bought without touching reservations', () => {
  const rice = product(4, 3);
  const items = [line(rice, 1)];
  assert.equal(inventory.check([rice], items).ok, true);
  inventory.reserve([rice], items);
  assert.deepEqual([rice.stock, rice.reserved], [3, 3]);
  assert.equal(inventory.check([rice], items).ok, false);
});

test('repeated product lines share one sellable limit', () => {
  const rice = product(9, 1);
  assert.equal(inventory.check([rice], [line(rice, 5), line(rice, 3)]).ok, true);
  assert.equal(inventory.check([rice], [line(rice, 5), line(rice, 4)]).ok, false);
  assert.equal(inventory.check([rice], [line(rice, -1), line(rice, 9)]).ok, false);
});

test('cancelling returns every product exactly once', () => {
  const rice = product(6, 2);
  const oil = { id: 2, sku: 'O-2', name: 'Oil', hsn: '1508', price: 90, stock: 5, reserved: 1 };
  const items = [line(rice, 2), line(oil, 3), line(rice, 1)];
  const db = { products: [rice, oil], orders: [{ id: 102, status: 'pending', items }] };
  const counts = () => db.products.map(p => [p.stock, p.reserved]);
  const before = counts();
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(), [[3, 2], [2, 1]]);
  assert.equal(orders.cancel(db, 102).ok, true);
  assert.deepEqual(counts(), before);
  assert.equal(orders.cancel(db, 102).ok, false);
  assert.deepEqual(counts(), before);
});
