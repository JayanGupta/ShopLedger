const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'SKU-1', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function line(qty) {
  return { id: 1, sku: 'SKU-1', name: 'Rice', hsn: '1006', price: 100, qty };
}

test('CURRENT BEHAVIOUR: check accepts the last sellable unit', () => {
  assert.equal(inventory.check([product(1, 0)], [line(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: check rejects more than sellable stock', () => {
  assert.equal(inventory.check([product(1, 0)], [line(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: check accepts zero quantity when one is sellable', () => {
  assert.equal(inventory.check([product(1, 0)], [line(0)]).ok, true);
});

test('CURRENT BEHAVIOUR: check accepts the last unreserved unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: cancellation restores deducted stock', () => {
  const p = product(4, 1);
  const items = [line(2)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', paymentMode: 'cash', items }] };
  assert.deepEqual([p.stock, p.reserved], [4, 1]);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [2, 1]);
  assert.equal(orders.cancel(db, 10, 'test').ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 1]);
  assert.equal(orders.cancel(db, 10, 'again').ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 1]);
});

test('exact sellable stock can be sold without touching reservations', () => {
  const p = product(4, 3);
  assert.equal(inventory.check([p], [line(1)]).ok, true);
  assert.equal(inventory.check([p], [line(2)]).ok, false);
});

test('duplicate lines cannot exceed sellable stock in aggregate', () => {
  const p = product(3, 0);
  assert.equal(inventory.check([p], [line(2), { ...line(2), id: '1' }]).ok, false);
  assert.equal(inventory.check([p], [line(2), line(1)]).ok, true);
});

test('reservation release retains its existing behavior', () => {
  const p = product(4, 3);
  inventory.release([p], [{ productId: 1, qty: 2 }]);
  assert.deepEqual([p.stock, p.reserved], [4, 1]);
});

test('cancellation restores stock exactly once and preserves reservations', () => {
  const p = product(4, 1);
  const items = [line(2)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', paymentMode: 'cash', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [2, 1]);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 1]);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 1]);
});
