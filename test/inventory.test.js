const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'GRN-007', name: 'Rice', hsn: '1006', price: 80, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function check(p, qty) {
  return inventory.check([p], [line(p, qty)]).ok;
}

test('Last sellable unit is available', () => {
  assert.equal(check(product(1, 0), 1), true);
});

test('CURRENT BEHAVIOUR: two exceed one', () => {
  assert.equal(check(product(1, 0), 2), false);
});

test('CURRENT BEHAVIOUR: zero passes stock check', () => {
  assert.equal(check(product(1, 0), 0), true);
});

test('Four in stock with three reserved permits exactly one', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(check(p, 1), true);
  assert.equal(check(p, 2), false);
});

test('Pending cancellation restores physical stock', () => {
  const p = product(8, 3);
  const order = { id: 101, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  const db = { products: [p], orders: [order] };
  assert.deepEqual([p.stock, p.reserved], [8, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [8, 3]);
});

test('Repeated lines can consume exactly the sellable stock but no more', () => {
  const p = product(7, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 3)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, true);
  assert.deepEqual([p.stock, p.reserved], [7, 3]);
});

test('Cancellation restores the last sellable unit exactly once', () => {
  const p = product(4, 3);
  const order = { id: 102, status: 'pending', paymentMode: 'cash', items: [line(p, 1)] };
  const db = { products: [p], orders: [order] };
  inventory.reserve(db.products, order.items);
  assert.equal(check(p, 1), false);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(check(p, 1), true);
});
