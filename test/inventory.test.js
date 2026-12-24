const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product() {
  return { id: 1, sku: 'SKU-1', name: 'Rice', hsn: '1006', price: 100, stock: 6, reserved: 3 };
}

function orderItem(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

test('CURRENT BEHAVIOUR: check accepts the last sellable unit and rejects excess', () => {
  const p = { id: 1, name: 'Rice', stock: 4, reserved: 3 };
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([p], [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check([p], [{ id: 1, qty: 0 }]).ok, true);
});

test('CURRENT BEHAVIOUR: cancellation restores deducted stock', () => {
  const p = product();
  const items = [orderItem(p, 1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items: items }] };
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [5, 3]);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});

test('check allows the exact sellable quantity without overselling', () => {
  const p = { id: 1, name: 'Rice', stock: 4, reserved: 3 };
  assert.equal(inventory.check([p], [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check([p], [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check([p], [{ id: 1, qty: 1 }, { id: 1, qty: 1 }]).ok, false);
});

test('cancellation restores stock exactly once without changing reserved units', () => {
  const p = product();
  const items = [orderItem(p, 2)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items: items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});
