'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'SKU-1', name: 'Test item', hsn: '1006', price: 25, stock, reserved };
}

function routeLine(qty) {
  return { id: 1, sku: 'SKU-1', name: 'Test item', hsn: '1006', price: 25, qty };
}

test('CURRENT BEHAVIOUR: inventory.check allows a quantity equal to sellable stock', () => {
  const result = inventory.check([product(1, 0)], [routeLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects a quantity greater than sellable stock', () => {
  const result = inventory.check([product(1, 0)], [routeLine(2)]);
  assert.equal(result.ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check accepts a zero quantity', () => {
  const result = inventory.check([product(1, 0)], [routeLine(0)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check allows the one unit left after reservations', () => {
  const result = inventory.check([product(4, 3)], [routeLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores its stock exactly once', () => {
  const item = product(4, 3);
  const order = {
    id: 1001,
    status: 'pending',
    paymentMode: 'cash',
    items: [routeLine(1)]
  };
  const db = { products: [item], orders: [order] };

  const before = { stock: item.stock, reserved: item.reserved };
  inventory.reserve(db.products, order.items);
  const afterReserve = { stock: item.stock, reserved: item.reserved };
  const result = orders.cancel(db, order.id, 'test cancellation');
  const afterCancel = { stock: item.stock, reserved: item.reserved };

  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.equal(result.ok, true);
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
  assert.equal(result.order.status, 'cancelled');

  const secondResult = orders.cancel(db, order.id, 'duplicate test cancellation');
  assert.equal(secondResult.ok, false);
  assert.deepEqual({ stock: item.stock, reserved: item.reserved }, { stock: 4, reserved: 3 });
});

test('inventory permits exactly sellable stock and cancellation restores it exactly once', () => {
  const item = product(4, 3);
  const line = routeLine(1);
  assert.deepEqual(inventory.check([item], [line]), { ok: true });
  assert.equal(inventory.check([item], [routeLine(2)]).ok, false);

  const db = {
    products: [item],
    orders: [{ id: 1002, status: 'pending', paymentMode: 'cash', items: [line] }]
  };
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: item.stock, reserved: item.reserved }, { stock: 3, reserved: 3 });

  const cancelled = orders.cancel(db, 1002, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepEqual({ stock: item.stock, reserved: item.reserved }, { stock: 4, reserved: 3 });

  const secondCancel = orders.cancel(db, 1002, 'duplicate cancellation');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: item.stock, reserved: item.reserved }, { stock: 4, reserved: 3 });
});
