const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 640, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function check(p, qty) {
  return inventory.check([p], [line(p, qty)]).ok;
}

test('CURRENT BEHAVIOUR: last unit', () => {
  assert.equal(check(product(1), 1), true);
});

test('CURRENT BEHAVIOUR: two requested', () => {
  assert.equal(check(product(1), 2), false);
});

test('CURRENT BEHAVIOUR: zero requested', () => {
  assert.equal(check(product(1), 0), false);
});

test('CURRENT BEHAVIOUR: three reserved', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(check(p, 1), true);
  assert.equal(check(p, 2), false);
});

test('CURRENT BEHAVIOUR: pending cancellation', () => {
  const p = product(6, 2);
  const order = { id: 7, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  const db = { products: [p], orders: [order] };
  const counts = () => [p.stock, p.reserved];
  assert.deepEqual(counts(), [6, 2]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(), [4, 2]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(), [6, 2]);
});

test('Sell exactly the available units across lines but never more', () => {
  const p = product(7, 3);
  assert.equal(check(p, 4), true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 3)]).ok, false);
  assert.equal(check(product(3, 3), 1), false);
});

test('Cancellation restores each product exactly once', () => {
  const a = product(4, 3);
  const b = { ...product(8, 1), id: 2, sku: 'R2' };
  const order = { id: 8, status: 'pending', items: [line(a, 1), line(b, 3)] };
  const db = { products: [a, b], orders: [order] };
  const before = db.products.map(p => ({ ...p }));
  inventory.reserve(db.products, order.items);
  assert.deepEqual([a.stock, b.stock], [3, 5]);
  assert.equal(orders.cancel(db, 8).ok, true);
  assert.deepEqual(db.products, before);
  assert.equal(orders.cancel(db, 8).ok, false);
  assert.deepEqual(db.products, before);
});
