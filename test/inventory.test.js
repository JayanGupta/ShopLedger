'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 11, sku: 'TEST-11', name: 'Test product', hsn: '1006', price: 10, stock, reserved };
}

test('FIXED BEHAVIOUR: inventory.check permits exact sellable quantity and rejects more', () => {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [{ id: 11, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([p], [{ id: 11, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check allows qty zero when stock is available', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [{ id: 11, qty: 0 }]), { ok: true });
});

test('FIXED BEHAVIOUR: reserved units reduce sellable stock before checking quantity', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [{ id: 11, qty: 1 }]).ok, true);
  assert.equal(inventory.check([p], [{ id: 11, qty: 2 }]).ok, false);
});

test('FIXED BEHAVIOUR: cancelling pending order restores stock exactly once', () => {
  const p = product(5, 1);
  const before = { stock: p.stock, reserved: p.reserved };
  const items = [{ id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: 2 }];
  const db = {
    products: [p],
    orders: [{ id: 101, status: 'pending', paymentMode: 'cash', items }]
  };

  inventory.reserve(db.products, items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 101, 'test cancellation');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 5, reserved: 1 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 1 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, before);

  const secondCancel = orders.cancel(db, 101, 'duplicate attempt');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, afterCancel);
});

