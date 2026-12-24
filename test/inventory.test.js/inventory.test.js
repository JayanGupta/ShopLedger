'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'SKU-1', name: 'Widget', hsn: '1006', price: 10, stock, reserved };
}

function orderLine(qty) {
  return { id: 1, sku: 'SKU-1', name: 'Widget', hsn: '1006', price: 10, qty };
}

test('FIXED BEHAVIOUR: inventory.check permits qty 1 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [orderLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [orderLine(2)]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /out of stock/);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [orderLine(0)]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check permits qty 1 when stock 4 has reserved 3', () => {
  const result = inventory.check([product(4, 3)], [orderLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: reserving then cancelling a pending order restores stock', () => {
  const p = product(5, 2);
  const line = orderLine(2);
  const db = {
    products: [p],
    orders: [{
      id: 1,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 20,
      items: [line]
    }]
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 1, 'customer changed mind');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
});

test('FIX TARGET: inventory.check permits exactly the sellable quantity but never more', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [orderLine(1)]), { ok: true });
  assert.equal(inventory.check([product(1, 0)], [orderLine(2)]).ok, false);
  assert.deepEqual(inventory.check([product(4, 3)], [orderLine(1)]), { ok: true });
});

test('FIX TARGET: cancelling an order restores stock exactly once', () => {
  const p = product(5, 2);
  const line = orderLine(2);
  const db = {
    products: [p],
    orders: [{
      id: 1,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 20,
      items: [line]
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const firstCancel = orders.cancel(db, 1, 'customer changed mind');
  const afterFirstCancel = { stock: p.stock, reserved: p.reserved };
  const secondCancel = orders.cancel(db, 1, 'duplicate attempt');
  const afterSecondCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(firstCancel.ok, true);
  assert.deepEqual(afterFirstCancel, { stock: 5, reserved: 2 });
  assert.equal(secondCancel.ok, false);
  assert.deepEqual(afterSecondCancel, { stock: 5, reserved: 2 });
});
