const { test } = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock = 1, reserved = 0) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function state(p) {
  return { stock: p.stock, reserved: p.reserved };
}

test('last sellable unit is accepted', () => {
  const p = product();
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: more than sellable stock is rejected', () => {
  const p = product();
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero quantity passes the stock check', () => {
  const p = product();
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('stock 4 reserved 3 allows exactly its one sellable unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('cancelling a pending order restores deducted stock exactly once', () => {
  const p = product(4, 1);
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items }] };
  assert.deepEqual(state(p), { stock: 4, reserved: 1 });
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual(state(p), { stock: 3, reserved: 1 });
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(state(p), { stock: 4, reserved: 1 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(state(p), { stock: 4, reserved: 1 });
});

test('last sellable unit can be sold and restored exactly once on cancellation', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items }] };
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual(state(p), { stock: 3, reserved: 3 });
  assert.equal(inventory.check(db.products, items).ok, false);
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual(state(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(state(p), { stock: 4, reserved: 3 });
});

test('repeated product lines cannot exceed the combined sellable quantity', () => {
  const p = product(4, 1);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
});
