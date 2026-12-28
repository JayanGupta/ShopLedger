const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product() {
  return { id: 1, sku: 'P1', name: 'Rice', hsn: '1006', price: 100, stock: 4, reserved: 3 };
}

function item(qty) {
  return { id: 1, sku: 'P1', name: 'Rice', hsn: '1006', price: 100, qty: qty };
}

test('CURRENT BEHAVIOUR: last sellable unit accepted', function () {
  assert.equal(inventory.check([product()], [item(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: excess quantity rejected', function () {
  assert.equal(inventory.check([product()], [item(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero quantity rejected', function () {
  assert.equal(inventory.check([product()], [item(0)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancellation restores stock', function () {
  const p = product();
  const items = [item(1)];
  const db = { products: [p], orders: [{ id: 1, status: 'pending', items: items }] };
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1).ok, false);
});

test('sellable limits and cancellation restore stock once', function () {
  const p = product();
  assert.equal(inventory.check([p], [item(1)]).ok, true);
  assert.equal(inventory.check([p], [item(2)]).ok, false);
  assert.equal(inventory.check([p], [item(1), item(1)]).ok, false);
  assert.equal(inventory.check([p], [item(0)]).ok, false);
  const items = [item(1)];
  const db = { products: [p], orders: [{ id: 1, status: 'pending', items: items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});
