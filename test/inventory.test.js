const test = require('node:test');
const assert = require('node:assert').strict;
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return { id: 7, sku: 'R-7', name: 'Rice', hsn: '1006', price: 90, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

test('last unit can be sold', () => {
  const p = product(1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('two units exceed one available', () => {
  const p = product(1);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero passes the stock check', () => {
  const p = product(1);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('three reserved leave the fourth unit sellable', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('cancellation restores physical stock and preserves reservations', () => {
  const p = product(6, 3);
  const items = [line(p, 2)];
  const db = { products: [p], orders: [{ id: 42, status: 'pending', items }] };
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});

test('combined lines can use all sellable stock but no more', () => {
  const p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 3)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('cancelling twice restores every item exactly once', () => {
  const p = product(5, 2);
  const other = { ...product(4, 1), id: 8, sku: 'R-8' };
  const items = [line(p, 1), line(other, 2), line(p, 2)];
  const db = { products: [p, other], orders: [{ id: 43, status: 'pending', items }] };
  const counts = () => db.products.map(item => [item.stock, item.reserved]);
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(), [[2, 2], [2, 1]]);
  assert.equal(orders.cancel(db, 43).ok, true);
  assert.deepEqual(counts(), [[5, 2], [4, 1]]);
  assert.equal(orders.cancel(db, 43).ok, false);
  assert.deepEqual(counts(), [[5, 2], [4, 1]]);
});
