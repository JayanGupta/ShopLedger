'use strict';

const test = require('node:test');
const assert = require('node:assert');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 7,
    sku: 'STK-007',
    name: 'Sample product',
    hsn: '1006',
    price: 100,
    stock,
    reserved
  };
}

function routeOrderItem(qty) {
  // Same shape created by POST /orders in routes/orders.js.
  return {
    id: 7,
    sku: 'STK-007',
    name: 'Sample product',
    hsn: '1006',
    price: 100,
    qty
  };
}

test('FIXED BEHAVIOUR: inventory.check allows qty 1 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [routeOrderItem(1)]);
  assert.deepStrictEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [routeOrderItem(2)]);
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.msg, 'Sample product is out of stock (1 sellable available)');
});

test('CURRENT BEHAVIOUR: inventory.check allows qty 0 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [routeOrderItem(0)]);
  assert.deepStrictEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: exact remaining stock is sellable after reservations', () => {
  const p = product(4, 3);
  assert.strictEqual(inventory.getSellableStock(p), 1);

  const result = inventory.check([p], [routeOrderItem(1)]);
  assert.deepStrictEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: cancellation restores stock for route-shaped order items', () => {
  const p = product(4, 3);
  const item = routeOrderItem(1);
  const db = {
    products: [p],
    orders: [{
      id: 1001,
      date: '15/03/2022',
      customer: 'Walk-in',
      paymentMode: 'cash',
      status: 'pending',
      items: [item],
      total: 100
    }]
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 1001, 'Test cancellation');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.order.status, 'cancelled');
  assert.deepStrictEqual(before, { stock: 4, reserved: 3 });
  assert.deepStrictEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.deepStrictEqual(afterCancel, { stock: 4, reserved: 3 });
});

test('CORRECT BEHAVIOUR: inventory.check allows the exact sellable quantity but rejects more', () => {
  const p = product(1, 0);
  const exact = inventory.check([p], [routeOrderItem(1)]);
  const over = inventory.check([p], [routeOrderItem(2)]);

  assert.deepStrictEqual(exact, { ok: true });
  assert.strictEqual(over.ok, false);
});

test('CORRECT BEHAVIOUR: cancelling a pending order restores stock exactly once', () => {
  const p = product(4, 3);
  const item = routeOrderItem(1);
  const db = {
    products: [p],
    orders: [{
      id: 1001,
      date: '15/03/2022',
      customer: 'Walk-in',
      paymentMode: 'cash',
      status: 'pending',
      items: [item],
      total: 100
    }]
  };

  inventory.reserve(db.products, [item]);
  assert.strictEqual(p.stock, 3);
  assert.strictEqual(p.reserved, 3);

  const firstCancel = orders.cancel(db, 1001, 'Test cancellation');
  assert.strictEqual(firstCancel.ok, true);
  assert.strictEqual(p.stock, 4);
  assert.strictEqual(p.reserved, 3);

  const secondCancel = orders.cancel(db, 1001, 'Repeated cancellation');
  assert.strictEqual(secondCancel.ok, false);
  assert.strictEqual(p.stock, 4);
  assert.strictEqual(p.reserved, 3);
});
