const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 640, stock: stock, reserved: reserved };
}

function line(qty) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 640, qty: qty };
}

test('CURRENT BEHAVIOUR: one sellable unit accepts qty 1 only', function () {
  const products = [product(1, 0)];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.equal(inventory.check(products, [line(1)]).ok, true);
  assert.equal(inventory.check(products, [line(2)]).ok, false);
  assert.equal(inventory.check(products, [line(0)]).ok, false);
});

test('CURRENT BEHAVIOUR: reserved units reduce sellable stock', function () {
  const products = [product(4, 3)];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.equal(inventory.check(products, [line(1)]).ok, true);
  assert.equal(inventory.check(products, [line(2)]).ok, false);
  assert.equal(inventory.check(products, [line(0)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancellation restores stock once and preserves reservations', function () {
  const items = [line(1)];
  const db = {
    products: [product(5, 3)],
    orders: [{ id: 1001, status: 'pending', items: items }]
  };
  assert.deepEqual([db.products[0].stock, db.products[0].reserved], [5, 3]);
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual([db.products[0].stock, db.products[0].reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([db.products[0].stock, db.products[0].reserved], [5, 3]);
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual([db.products[0].stock, db.products[0].reserved], [5, 3]);
});

test('Exactly the sellable quantity can be purchased', function () {
  const products = [product(4, 3)];
  assert.equal(inventory.check(products, [line(1)]).ok, true);
  assert.equal(inventory.check(products, [line(2)]).ok, false);
  assert.equal(inventory.check(products, [line(0)]).ok, false);
  assert.equal(inventory.check(products, [line(1), line(1)]).ok, false);
});

test('Cancellation restores physical stock exactly once', function () {
  const items = [line(1)];
  const db = {
    products: [product(5, 3)],
    orders: [{ id: 1001, status: 'pending', items: items }]
  };
  inventory.reserve(db.products, items);
  assert.deepEqual([db.products[0].stock, db.products[0].reserved], [4, 3]);
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual([db.products[0].stock, db.products[0].reserved], [5, 3]);
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual([db.products[0].stock, db.products[0].reserved], [5, 3]);
});
