'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, name: 'Test item', price: 10, stock, reserved };
}

function item(qty) {
  return { id: 1, sku: 'T-1', name: 'Test item', hsn: '1006', price: 10, qty };
}

test('CURRENT BEHAVIOUR: inventory.check permits exactly sellable stock and zero', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [item(1)]).ok, true);
  assert.equal(inventory.check([p], [item(2)]).ok, false);
  assert.equal(inventory.check([p], [item(0)]).ok, true);
});

test('CURRENT BEHAVIOUR: reserved units are excluded from sellable stock, exact amount allowed', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [item(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: cancelling a reserved id-based line restores stock', () => {
  const p = product(5, 2);
  const line = item(2); // Same fields routes/orders.js persists: id, not productId.
  const db = {
    products: [p],
    orders: [{ id: 9, status: 'pending', paymentMode: 'cash', items: [line], total: 20 }]
  };
  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, [line]);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  assert.equal(orders.cancel(db, 9, 'test').ok, true);
  const afterCancel = { stock: p.stock, reserved: p.reserved };
  assert.deepEqual({ before, afterReserve, afterCancel }, {
    before: { stock: 5, reserved: 2 },
    afterReserve: { stock: 3, reserved: 2 },
    afterCancel: { stock: 5, reserved: 2 }
  });
});

test('FIX: inventory permits exact sellable quantity but rejects excess', () => {
  const p = product(1, 0);
  assert.equal(inventory.check([p], [item(1)]).ok, true);
  assert.equal(inventory.check([p], [item(2)]).ok, false);
  const five = product(5, 0);
  assert.equal(inventory.check([five], [item(3), item(2)]).ok, true);
  assert.equal(inventory.check([five], [item(3), item(3)]).ok, false);
});

test('FIX: cancellation restores stock exactly once for persisted id-based lines', () => {
  const p = product(5, 2);
  const line = item(2);
  const db = {
    products: [p],
    orders: [{ id: 9, status: 'pending', paymentMode: 'cash', items: [line], total: 20 }]
  };
  inventory.reserve(db.products, [line]);
  assert.equal(p.stock, 3);
  assert.equal(orders.cancel(db, 9, 'test').ok, true);
  assert.equal(p.stock, 5);
  assert.equal(p.reserved, 2);
  assert.equal(orders.cancel(db, 9, 'again').ok, false);
  assert.equal(p.stock, 5);
});
