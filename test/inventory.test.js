'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('FIXED BEHAVIOUR: inventory.check allows buying exactly one sellable unit', () => {
  const products = [{ id: 1, name: 'Last Unit', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantity two when one unit is sellable', () => {
  const products = [{ id: 1, name: 'Last Unit', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Last Unit is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts a zero quantity when one unit is sellable', () => {
  const products = [{ id: 1, name: 'Last Unit', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check allows one sellable unit when stock 4 has reserved 3', () => {
  const products = [{ id: 1, name: 'Reserved Stock', stock: 4, reserved: 3 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a pending route-shaped order restores physical stock and keeps reservations', () => {
  const product = {
    id: 9,
    sku: 'STK-009',
    name: 'Stock Item',
    hsn: '1006',
    price: 40,
    stock: 5,
    reserved: 2
  };
  const items = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 2
  }];
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      items: items,
      total: 84
    }]
  };
  const before = { stock: product.stock, reserved: product.reserved };

  inventory.reserve(db.products, items);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const result = orders.cancel(db, 1001, 'test cancellation');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
});

test('FIXED BEHAVIOUR: inventory.check allows exactly the remaining sellable quantity but rejects more', () => {
  const products = [{ id: 1, name: 'Last Unit', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('FIXED BEHAVIOUR: cancellation restores route-shaped order stock exactly once', () => {
  const product = {
    id: 9,
    sku: 'STK-009',
    name: 'Stock Item',
    hsn: '1006',
    price: 40,
    stock: 5,
    reserved: 2
  };
  const items = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 2
  }];
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      items: items,
      total: 84
    }]
  };

  inventory.reserve(db.products, items);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 3, reserved: 2 });

  const cancelled = orders.cancel(db, 1001, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 2 });

  const repeated = orders.cancel(db, 1001, 'repeat cancellation');
  assert.equal(repeated.ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 2 });
});
