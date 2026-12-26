'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'TEA-001', name: 'Packaged Tea', hsn: '0902', price: 100, stock, reserved };
}

function orderLine(qty) {
  return { id: 1, sku: 'TEA-001', name: 'Packaged Tea', hsn: '0902', price: 100, qty };
}

test('CURRENT BEHAVIOUR: inventory.check allows qty 1 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [orderLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [orderLine(2)]);
  assert.deepEqual(result, { ok: false, msg: 'Packaged Tea is out of stock (1 sellable available)' });
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [orderLine(0)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check allows one remaining sellable unit from stock 4 reserved 3', () => {
  assert.equal(inventory.getSellableStock(product(4, 3)), 1);
  const result = inventory.check([product(4, 3)], [orderLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: pending order cancellation restores stock after reserve', () => {
  const p = product(6, 2);
  const line = orderLine(2);
  const db = {
    products: [p],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: [line] }]
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 1001, 'customer changed mind');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 6, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 6, reserved: 2 });
});

test('FIXED BEHAVIOUR: inventory.check allows exactly the sellable quantity and rejects more', () => {
  const products = [product(4, 3)];

  assert.deepEqual(inventory.check(products, [orderLine(1)]), { ok: true });
  assert.deepEqual(inventory.check(products, [orderLine(2)]), {
    ok: false,
    msg: 'Packaged Tea is out of stock (1 sellable available)'
  });
});

test('FIXED BEHAVIOUR: cancelling a pending order restores stock exactly once', () => {
  const p = product(6, 2);
  const line = orderLine(2);
  const db = {
    products: [p],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: [line] }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 2 });

  const firstCancel = orders.cancel(db, 1001, 'customer changed mind');
  assert.equal(firstCancel.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 6, reserved: 2 });

  const secondCancel = orders.cancel(db, 1001, 'repeat request');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 6, reserved: 2 });
});
