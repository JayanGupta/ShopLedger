const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock = 1, reserved = 0) {
  return { id: 7, sku: 'RICE-7', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function line(qty) {
  return { id: 7, sku: 'RICE-7', name: 'Rice', hsn: '1006', price: 100, qty };
}

test('CURRENT BEHAVIOUR: last sellable unit is accepted', () => {
  assert.equal(inventory.check([product()], [line(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: quantity above stock is rejected', () => {
  assert.equal(inventory.check([product()], [line(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero quantity is accepted with stock available', () => {
  assert.equal(inventory.check([product()], [line(0)]).ok, true);
});

test('CURRENT BEHAVIOUR: reserved units reduce sellable stock', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(1)]).ok, true);
  assert.equal(inventory.check([p], [line(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock', () => {
  const p = product(4, 3);
  const items = [line(1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items }] };
  const snapshot = () => [p.stock, p.reserved];
  assert.deepEqual(snapshot(), [4, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual(snapshot(), [3, 3]);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(snapshot(), [4, 3]);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(snapshot(), [4, 3]);
});

test('Sellable quantity is inclusive and repeated lines cannot oversell', () => {
  const p = product(4, 3);
  assert.equal(inventory.check([p], [line(1)]).ok, true);
  assert.equal(inventory.check([p], [line(2)]).ok, false);
  assert.equal(inventory.check([p], [line(1), line(1)]).ok, false);
});

test('Cancellation restores sold stock exactly once without changing reservations', () => {
  const p = product(4, 3);
  const items = [line(1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});
