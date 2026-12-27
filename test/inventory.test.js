'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return { id: 7, sku: 'TEST-7', name: 'Test item', hsn: '0007', price: 25, stock, reserved };
}

test('CURRENT BEHAVIOUR: inventory.check allows buying the last sellable unit', () => {
  assert.deepEqual(inventory.check([product(1)], [{ id: 7, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantities above stock and accepts zero', () => {
  const products = [product(1)];
  assert.equal(inventory.check(products, [{ id: 7, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check allows the last unreserved unit', () => {
  assert.equal(inventory.getSellableStock(product(4, 3)), 1);
  assert.equal(inventory.check([product(4, 3)], [{ id: 7, qty: 1 }]).ok, true);
});

test('CURRENT BEHAVIOUR: reserve then cancel restores stock for route-shaped items', () => {
  const db = {
    products: [product(5, 2)],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 25,
      items: [{ id: 7, sku: 'TEST-7', name: 'Test item', hsn: '0007', price: 25, qty: 1 }]
    }]
  };
  const items = db.orders[0].items;

  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });
  inventory.reserve(db.products, items);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 4, reserved: 2 });
  assert.equal(orders.cancel(db, 1001, 'test').ok, true);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });
});

test('inventory.check allows exactly the sellable quantity and rejects more', () => {
  const products = [product(4, 3)];
  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 7, qty: 2 }]).ok, false);
});

test('orders.cancel restores route-shaped order items to stock exactly once', () => {
  const db = {
    products: [product(5, 2)],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 25,
      items: [{ id: 7, sku: 'TEST-7', name: 'Test item', hsn: '0007', price: 25, qty: 1 }]
    }]
  };
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 4, reserved: 2 });

  assert.equal(orders.cancel(db, 1001, 'test').ok, true);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });
  assert.equal(orders.cancel(db, 1001, 'again').ok, false);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });
});
