'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 7,
    sku: 'TEST-007',
    name: 'Test Product',
    hsn: '1006',
    price: 100,
    stock,
    reserved
  };
}

test('FIXED BEHAVIOUR: inventory.check allows buying the last sellable unit', () => {
  const products = [product(1, 0)];

  const result = inventory.check(products, [{ id: 7, qty: 1 }]);

  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantity above sellable stock', () => {
  const products = [product(1, 0)];

  const result = inventory.check(products, [{ id: 7, qty: 2 }]);

  assert.equal(result.ok, false);
  assert.equal(result.msg, 'Test Product is out of stock (1 sellable available)');
});

test('CURRENT BEHAVIOUR: inventory.check accepts a zero quantity when sellable stock is one', () => {
  const products = [product(1, 0)];

  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 0 }]), { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check allows buying stock 4 with 3 reserved', () => {
  const products = [product(4, 3)];

  const result = inventory.check(products, [{ id: 7, qty: 1 }]);

  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a pending route-shaped order restores stock once', () => {
  const item = { id: 7, sku: 'TEST-007', name: 'Test Product', hsn: '1006', price: 100, qty: 2 };
  const db = {
    products: [product(10, 3)],
    orders: [{
      id: 2001,
      status: 'pending',
      paymentMode: 'cash',
      customer: 'Walk-in',
      customerId: null,
      items: [item],
      total: 200
    }]
  };
  const p = db.products[0];

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 2001, 'Customer cancelled');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 10, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 8, reserved: 3 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 10, reserved: 3 });

  const secondCancel = orders.cancel(db, 2001, 'Cancel again');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, afterCancel);
});

test('CORRECT BEHAVIOUR: inventory.check allows the last unit but rejects quantities above sellable stock', () => {
  const products = [product(1, 0)];

  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 7, qty: 2 }]).ok, false);
});

test('CORRECT BEHAVIOUR: cancelling a pending route-shaped order restores stock exactly once', () => {
  const item = { id: 7, sku: 'TEST-007', name: 'Test Product', hsn: '1006', price: 100, qty: 2 };
  const db = {
    products: [product(10, 3)],
    orders: [{
      id: 2001,
      status: 'pending',
      paymentMode: 'cash',
      customer: 'Walk-in',
      customerId: null,
      items: [item],
      total: 200
    }]
  };
  const p = db.products[0];

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 3 });

  const result = orders.cancel(db, 2001, 'Customer cancelled');
  assert.equal(result.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 10, reserved: 3 });

  const secondCancel = orders.cancel(db, 2001, 'Cancel again');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 10, reserved: 3 });
});
