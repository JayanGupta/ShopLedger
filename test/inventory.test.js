'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product() {
  return { id: 1, sku: 'DRY-001', name: 'Ghee', hsn: '0405', price: 450, stock: 4, reserved: 3 };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

function counts(p) {
  return { stock: p.stock, reserved: p.reserved };
}

test('CURRENT BEHAVIOUR: one sellable unit accepts one and rejects two', () => {
  const p = product();
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [line(p, 1)]), { ok: true });
  assert.deepEqual(inventory.check([p], [line(p, 2)]), {
    ok: false, msg: 'Ghee is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: zero quantity passes with one sellable unit', () => {
  const p = product();
  assert.deepEqual(inventory.check([p], [line(p, 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock once', () => {
  const p = product();
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items }] };
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
});

test('REGRESSION: the last sellable unit can be bought without overselling', () => {
  const p = product();
  assert.deepEqual(inventory.check([p], [line(p, 1)]), { ok: true });
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 1)]).ok, false);
});

test('REGRESSION: cancellation restores physical stock exactly once', () => {
  const p = product();
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
});
