const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 11, sku: 'SPC-001', name: 'Chilli powder', hsn: '0904', price: 220, stock, reserved };
}

// Match the fields persisted by POST /api/orders.
function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function counts({ stock, reserved }) {
  return { stock, reserved };
}

test('one remaining unit can be sold', () => {
  const p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('two units exceed one sellable unit', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: check accepts zero when one unit is sellable', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('four in stock and three reserved allows exactly one unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
});

test('repeated lines cannot exceed sellable stock', () => {
  const p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('cancelling a pending order restores physical stock', () => {
  const p = product(8, 3);
  const order = { id: 101, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  const db = { products: [p], orders: [order] };

  assert.deepEqual(counts(p), { stock: 8, reserved: 3 });
  assert.equal(inventory.check(db.products, order.items).ok, true);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(p), { stock: 6, reserved: 3 });

  assert.equal(orders.cancel(db, '101', 'Order withdrawn').ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(p), { stock: 8, reserved: 3 });
});

test('selling exactly the remaining quantity leaves only reserved stock', () => {
  const p = product(7, 3);
  const items = [line(p, 4)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  assert.equal(inventory.check([p], [line(p, 1)]).ok, false);
});

test('split quantities can reach the limit but cannot exceed it', () => {
  const p = product(7, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 3)]).ok, false);
  assert.deepEqual(counts(p), { stock: 7, reserved: 3 });
});

test('invalid quantities cannot offset other lines for the same product', () => {
  const p = product(4, 3);
  assert.equal(inventory.check([p], [line(p, -1), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 'bad'), line(p, 1)]).ok, false);
});

test('cancelling twice restores all lines exactly once', () => {
  const p = product(8, 3);
  const rice = { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, stock: 5, reserved: 1 };
  const items = [line(p, 2), line(rice, 2), line(p, 1)];
  const order = { id: 102, status: 'pending', paymentMode: 'cash', items };
  const db = { products: [p, rice], orders: [order] };
  const before = db.products.map(counts);
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual(db.products.map(counts), [{ stock: 5, reserved: 3 }, { stock: 3, reserved: 1 }]);

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products.map(counts), before);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products.map(counts), before);
});
