const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('FIXED BEHAVIOUR: exact sellable quantity can be purchased', () => {
  const products = [{ id: 1, name: 'Rice', stock: 4, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('FIXED BEHAVIOUR: cancellation restores stock exactly once', () => {
  const product = { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 50, stock: 4, reserved: 1 };
  const items = [{ id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty: 2 }];
  const db = { products: [product], orders: [{ id: 1001, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 2, reserved: 1 });
  assert.equal(orders.cancel(db, 1001, 'Test').ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 1 });
  assert.equal(orders.cancel(db, 1001, 'Again').ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 1 });
});

test('FIXED BEHAVIOUR: repeated lines cannot exceed sellable stock', () => {
  const products = [{ id: 1, name: 'Rice', stock: 4, reserved: 1 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }, { id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }, { id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: last sellable unit is accepted', () => {
  const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
});

test('CURRENT BEHAVIOUR: more than sellable is rejected', () => {
  const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: zero quantity is accepted', () => {
  const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 0 }]).ok, true);
});

test('CURRENT BEHAVIOUR: reserved units leave the last sellable unit accepted', () => {
  const products = [{ id: 1, name: 'Rice', stock: 4, reserved: 3 }];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
});

test('CURRENT BEHAVIOUR: cancelling pending order restores stock without changing holds', () => {
  const product = { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 50, stock: 4, reserved: 1 };
  const items = [{ id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty: 2 }];
  const db = { products: [product], orders: [{ id: 1001, status: 'pending', items }] };
  const snapshot = () => ({ stock: product.stock, reserved: product.reserved });
  assert.deepEqual(snapshot(), { stock: 4, reserved: 1 });
  inventory.reserve(db.products, items);
  assert.deepEqual(snapshot(), { stock: 2, reserved: 1 });
  assert.equal(orders.cancel(db, 1001, 'Test').ok, true);
  assert.deepEqual(snapshot(), { stock: 4, reserved: 1 });
  assert.equal(db.orders[0].status, 'cancelled');
});
