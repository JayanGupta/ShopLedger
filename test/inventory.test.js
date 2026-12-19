const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 11, sku: 'SPC-001', name: 'Chilli', hsn: '0904', price: 220, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

test('allow the last unit', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two requested', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('reject zero quantity', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, false);
});

test('allow only the unreserved unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('pending cancellation returns stock and preserves reservations', () => {
  const p = product(6, 3);
  const items = [line(p, 2)];
  const db = { products: [p], orders: [] };
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  inventory.reserve(db.products, items);
  db.orders.push({ id: 42, status: 'pending', paymentMode: 'cash', items });
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});

test('regression: exact sellable quantity is allowed but no more', () => {
  const p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 3)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 4)]).ok, false);
  assert.equal(inventory.check([product(2, 2)], [line(p, 1)]).ok, false);
});

test('regression: repeated lines share the same stock limit', () => {
  const p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 1)]).ok, true);
});

test('regression: cancellation restores every product exactly once', () => {
  const a = product(5, 2);
  const b = { ...product(3, 0), id: 12, sku: 'SPC-002' };
  const items = [line(a, 2), line(b, 1)];
  const db = { products: [a, b], orders: [{ id: 42, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([a.stock, b.stock], [3, 2]);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.deepEqual([a.stock, a.reserved, b.stock, b.reserved], [5, 2, 3, 0]);
  assert.equal(orders.cancel(db, 42).ok, false);
  assert.deepEqual([a.stock, a.reserved, b.stock, b.reserved], [5, 2, 3, 0]);
});
