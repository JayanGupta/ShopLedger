const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function item(qty) {
  return { id: 7, sku: 'RICE', name: 'Rice', hsn: '1006', price: 50, qty };
}

function product(stock, reserved) {
  return { id: 7, name: 'Rice', stock, reserved };
}

test('split lines may exhaust sellable stock but cannot exceed it', () => {
  const products = [product(5, 3)];
  assert.equal(inventory.check(products, [item(1), item(1)]).ok, true);
  assert.equal(inventory.check(products, [item(1), item(1), item(1)]).ok, false);
});

test('checkout accepts the last sellable unit', () => {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.check([p], [item(1)]).ok, true);
  }
});

test('quantity above sellable stock is rejected', () => {
  assert.equal(inventory.check([product(4, 3)], [item(2)]).ok, false);
});

test('a zero-unit line consumes no stock in the inventory module', () => {
  const products = [product(4, 3)];
  assert.equal(inventory.check(products, [item(0)]).ok, true);
  inventory.reserve(products, [item(0)]);
  assert.deepEqual(products, [product(4, 3)]);
});

test('cancellation restores physical stock exactly once and preserves quote reservations', () => {
  const db = { products: [product(8, 3)], orders: [], nextOrderId: 1 };
  const items = [item(2)];
  inventory.reserve(db.products, items);
  assert.deepEqual(db.products, [product(6, 3)]);
  const order = orders.add(db, { items, status: 'pending' });
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products, [product(8, 3)]);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products, [product(8, 3)]);
});
