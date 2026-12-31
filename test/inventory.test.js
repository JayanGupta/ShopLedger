const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'SKU-1', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function lineItem(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('CURRENT BEHAVIOUR: sellable one accepts quantity one and zero but rejects two', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [lineItem(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [lineItem(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [lineItem(p, 0)]).ok, true);
});

test('CURRENT BEHAVIOUR: reserved units leave one sellable unit available for sale', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [lineItem(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock', () => {
  const p = product(4, 3);
  const items = [lineItem(p, 1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items }] };
  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  assert.equal(orders.cancel(db, 10).ok, true);
  const afterCancel = { stock: p.stock, reserved: p.reserved };
  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
});

test('selling exactly the remaining sellable stock is allowed, but overselling is rejected', () => {
  const p = product(4, 3);
  assert.equal(inventory.check([p], [lineItem(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [lineItem(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [lineItem(p, 1), lineItem(p, 1)]).ok, false);
});

test('cancelling restores physical stock exactly once without changing reservations', () => {
  const p = product(4, 3);
  const items = [lineItem(p, 1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});
