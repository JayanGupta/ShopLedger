const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'SKU-1', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('CURRENT BEHAVIOUR: sellable 1 accepts qty 1', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: sellable 1 rejects qty 2', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: sellable 1 accepts qty 0', () => {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [line(p, 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock 4 reserved 3 accepts qty 1', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: pending cancellation restores deducted stock', () => {
  const p = product(4, 1);
  const items = [line(p, 2)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items }] };
  const snapshot = () => ({ stock: p.stock, reserved: p.reserved });
  const before = snapshot();
  inventory.reserve(db.products, items);
  const afterReserve = snapshot();
  const result = orders.cancel(db, 10, 'test');
  const afterCancel = snapshot();

  assert.deepEqual(before, { stock: 4, reserved: 1 });
  assert.deepEqual(afterReserve, { stock: 2, reserved: 1 });
  assert.deepEqual(afterCancel, { stock: 4, reserved: 1 });
  assert.equal(result.ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
});

test('CORRECT BEHAVIOUR: last sellable unit can be bought and cancellation restores it once', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items }] };
  assert.equal(inventory.check(db.products, items).ok, true);
  assert.equal(inventory.check(db.products, [line(p, 2)]).ok, false);
  inventory.reserve(db.products, items);
  assert.equal(p.stock, 3);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});


test('CORRECT BEHAVIOUR: duplicate lines cannot exceed sellable stock', () => {
  const p = product(4, 3);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 1)]).ok, false);
});
