'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, stock, reserved };
}

// Order lines have the same fields as routes/orders.js saves.
function line(qty) {
  return { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, qty };
}

function stockState(p) {
  return { stock: p.stock, reserved: p.reserved };
}

test('CURRENT BEHAVIOUR: check accepts the last sellable unit and rejects larger quantities', () => {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.getSellableStock(p), 1);
    assert.deepEqual(inventory.check([p], [line(1)]), { ok: true });
    assert.deepEqual(inventory.check([p], [line(2)]), {
      ok: false, msg: 'Rice is out of stock (1 sellable available)'
    });
  }
});

test('CURRENT BEHAVIOUR: check accepts zero when one unit is sellable', () => {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.deepEqual(inventory.check([p], [line(0)]), { ok: true });
  }
});

test('CURRENT BEHAVIOUR: cancel restores physical stock once', () => {
  const p = product(6, 3);
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [line(2)] };
  const db = { products: [p], orders: [order] };
  assert.deepEqual(stockState(p), { stock: 6, reserved: 3 });
  inventory.reserve(db.products, order.items);
  assert.deepEqual(stockState(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1001, 'Test').ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(stockState(p), { stock: 6, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(stockState(p), { stock: 6, reserved: 3 });
});

test('FIXED BEHAVIOUR: the last sellable unit can be bought but not exceeded', () => {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.check([p], [line(1)]).ok, true);
    assert.equal(inventory.check([p], [line(2)]).ok, false);
    assert.equal(inventory.check([p], [line(1), line(1)]).ok, false);
  }
});

test('FIXED BEHAVIOUR: cancellation restores physical stock exactly once', () => {
  const p = product(6, 3);
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [line(2)] };
  const db = { products: [p], orders: [order] };
  inventory.reserve(db.products, order.items);
  assert.deepEqual(stockState(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual(stockState(p), { stock: 6, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual(stockState(p), { stock: 6, reserved: 3 });
});
