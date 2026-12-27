'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('inventory.check accepts qty 1 when sellable stock is 1', () => {
  const products = [{ id: 1, name: 'Last unit item', stock: 1, reserved: 0 }];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const products = [{ id: 1, name: 'Last unit item', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const products = [{ id: 1, name: 'Last unit item', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 0 }]).ok, true);
});

test('inventory.check allows the one unit remaining after reservations', () => {
  const products = [{ id: 1, name: 'Reserved item', stock: 4, reserved: 3 }];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
});

test('pending cancellation restores stock deducted by reserve and preserves reserved units', () => {
  const product = {
    id: 7,
    sku: 'SKU-7',
    name: 'Test product',
    hsn: '1006',
    price: 100,
    stock: 5,
    reserved: 2
  };
  // Match the order line created by routes/orders.js exactly.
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
    orders: [{ id: 77, status: 'pending', paymentMode: 'cash', items }]
  };

  const before = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, items);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const cancelled = orders.cancel(db, 77, 'test cancellation');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(cancelled.ok, true);
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
});

test('inventory allows exactly sellable stock and cancellation restores deducted stock once', () => {
  const product = {
    id: 7,
    sku: 'SKU-7',
    name: 'Test product',
    hsn: '1006',
    price: 100,
    stock: 5,
    reserved: 2
  };
  const items = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 3
  }];
  const db = {
    products: [product],
    orders: [{ id: 78, status: 'pending', paymentMode: 'cash', items }]
  };

  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 2, reserved: 2 });

  const cancelled = orders.cancel(db, 78, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 2 });

  const repeated = orders.cancel(db, 78, 'repeat cancellation');
  assert.equal(repeated.ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 5, reserved: 2 });
});
