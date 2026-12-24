'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', stock, reserved };
}

function lineItem(qty) {
  return {
    id: 7,
    sku: 'SKU-7',
    name: 'Test product',
    hsn: '1006',
    price: 100,
    qty
  };
}

test('FIXED BEHAVIOUR: inventory.check allows buying the last sellable unit', () => {
  const result = inventory.check([product(1, 0)], [lineItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects a quantity greater than sellable stock', () => {
  const result = inventory.check([product(1, 0)], [lineItem(2)]);
  assert.equal(result.ok, false);
  assert.equal(result.msg, 'Test product is out of stock (1 sellable available)');
});

test('CURRENT BEHAVIOUR: inventory.check accepts quantity zero', () => {
  const result = inventory.check([product(1, 0)], [lineItem(0)]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: reserved stock leaves the remaining sellable unit purchasable', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);

  const result = inventory.check([p], [lineItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: cancel restores stock for route-shaped order items exactly once', () => {
  const p = product(10, 3);
  const order = {
    id: 1101,
    status: 'pending',
    paymentMode: 'cash',
    items: [lineItem(2)]
  };
  const db = { products: [p], orders: [order] };
  const before = { stock: p.stock, reserved: p.reserved };

  inventory.reserve(db.products, order.items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };

  const result = orders.cancel(db, order.id, 'Customer changed mind');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 10, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 8, reserved: 3 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 10, reserved: 3 });

  const repeated = orders.cancel(db, order.id, 'Second cancellation');
  assert.equal(repeated.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 10, reserved: 3 });
});

test('FIXED BEHAVIOUR: inventory.check allows the exact sellable quantity but blocks more', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [lineItem(1)]), { ok: true });
  assert.equal(inventory.check([product(1, 0)], [lineItem(2)]).ok, false);
  assert.deepEqual(inventory.check([product(4, 3)], [lineItem(1)]), { ok: true });
});

test('FIXED BEHAVIOUR: cancel restores route-shaped order stock exactly once', () => {
  const p = product(10, 3);
  const order = { id: 1102, status: 'pending', paymentMode: 'cash', items: [lineItem(2)] };
  const db = { products: [p], orders: [order] };

  inventory.reserve(db.products, order.items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 3 });

  const canceled = orders.cancel(db, order.id, 'Customer changed mind');
  assert.equal(canceled.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 10, reserved: 3 });

  const repeated = orders.cancel(db, order.id, 'Second cancellation');
  assert.equal(repeated.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 10, reserved: 3 });
});
