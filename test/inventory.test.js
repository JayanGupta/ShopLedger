const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock = 1, reserved = 0) {
  return { id: 7, sku: 'R-7', name: 'Rice', hsn: '1006', price: 80, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function counts({ stock, reserved }) {
  return { stock, reserved };
}

test('accepts the last unit', () => {
  const p = product();
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('rejects two when one is sellable', () => {
  const p = product();
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: accepts zero quantity', () => {
  const p = product();
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('accepts one with four stocked and three reserved', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('pending cancellation restores stock and preserves reservations', () => {
  const p = product(8, 3);
  const order = { id: 42, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  const db = { products: [p], orders: [order] };

  assert.deepEqual(counts(p), { stock: 8, reserved: 3 });
  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(p), { stock: 6, reserved: 3 });
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(p), { stock: 8, reserved: 3 });
});

test('split lines can buy exactly the sellable total but no more', () => {
  const p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('selling all available stock and cancelling twice restores it once', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 9, status: 'pending', items }] };
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  assert.equal(inventory.check(db.products, items).ok, false);
  assert.equal(orders.cancel(db, 9).ok, true);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 9).ok, false);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
});
