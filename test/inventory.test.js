const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 6, sku: 'DRY-001', name: 'Ghee', hsn: '0405', price: 450, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function accepts(p, qty) {
  return inventory.check([p], [line(p, qty)]).ok;
}

test('last sellable unit', () => {
  assert.equal(accepts(product(1, 0), 1), true);
  assert.equal(accepts(product(4, 3), 1), true);
});

test('excess quantity', () => {
  assert.equal(accepts(product(1, 0), 2), false);
  assert.equal(accepts(product(4, 3), 2), false);
});

test('zero quantity', () => {
  assert.equal(accepts(product(1, 0), 0), false);
});

test('cancel pending order', () => {
  const p = product(6, 3);
  const order = { id: 1007, status: 'pending', items: [line(p, 2)] };
  const db = { products: [p], orders: [order] };
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  inventory.reserve(db.products, order.items);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});

test('cart cannot exceed combined sellable stock', () => {
  const p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 1)]).ok, true);
});

test('last unit can be sold and restored exactly once', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 1, status: 'pending', items }] };
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.equal(inventory.check(db.products, items).ok, false);
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});
