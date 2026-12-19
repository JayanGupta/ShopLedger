const test = require('node:test');
const assert = require('node:assert').strict;
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 50, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

test('allows an exact split sale and restores it once', () => {
  const p = product(6, 3);
  const items = [line(p, 1), line(p, 2)];
  const db = { products: [p], orders: [{ id: 11, status: 'pending', items }] };
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 11).ok, true);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  assert.equal(orders.cancel(db, 11).ok, false);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});

test('rejects combined quantities above sellable stock', () => {
  const p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('allows all remaining units on one line', () => {
  const p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 3)]).ok, true);
});

test('allows the last unit', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('rejects two with one sellable', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: accepts zero with one sellable', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('allows the last unreserved unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('cancellation restores physical stock', () => {
  const p = product(6, 2);
  const items = [line(p, 2)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items }] };
  assert.deepEqual([p.stock, p.reserved], [6, 2]);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [4, 2]);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [6, 2]);
});
