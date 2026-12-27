'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 9, sku: 'TEST-009', name: 'Test product', hsn: '1006', price: 10, stock, reserved };
}

function orderItem(qty) {
  // Match the item shape constructed by routes/orders.js.
  return { id: 9, sku: 'TEST-009', name: 'Test product', hsn: '1006', price: 10, qty };
}

test('FIXED BEHAVIOUR: check accepts qty equal to the one sellable unit', () => {
  const result = inventory.check([product(1, 0)], [orderItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: check rejects qty greater than the one sellable unit', () => {
  const result = inventory.check([product(1, 0)], [orderItem(2)]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /out of stock/);
});

test('CURRENT BEHAVIOUR: check accepts qty zero when one unit is sellable', () => {
  const result = inventory.check([product(1, 0)], [orderItem(0)]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: reserved stock reduces sellable quantity, and equality is accepted', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  const result = inventory.check([p], [orderItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a pending order restores stock and leaves reserved units unchanged', () => {
  const p = product(4, 3);
  const item = orderItem(1);
  const db = {
    products: [p],
    orders: [{ id: 41, status: 'pending', paymentMode: 'cash', items: [item] }]
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 41, 'Test cancellation');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.equal(result.ok, true);
  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
  assert.equal(result.order.status, 'cancelled');
});

test('FIXED BEHAVIOUR: check accepts the exact sellable quantity but rejects more', () => {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [orderItem(1)]), { ok: true });
  assert.equal(inventory.check([p], [orderItem(2)]).ok, false);
});

test('FIXED BEHAVIOUR: cancelling restores stock once and leaves reserved stock unchanged', () => {
  const p = product(4, 3);
  const item = orderItem(1);
  const db = {
    products: [p],
    orders: [{ id: 42, status: 'pending', paymentMode: 'cash', items: [item] }]
  };

  inventory.reserve(db.products, [item]);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });
  const cancelled = orders.cancel(db, 42, 'Test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });

  const repeated = orders.cancel(db, 42, 'Repeat cancellation');
  assert.equal(repeated.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});

