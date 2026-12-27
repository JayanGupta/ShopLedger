'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('inventory.check allows buying the one sellable unit', () => {
  const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});
test('CURRENT BEHAVIOUR: inventory.check rejects buying more than the one sellable unit', () => {
  const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check accepts quantity zero when one unit is sellable', () => {
  const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('inventory.check permits exactly the unreserved quantity', () => {
  const products = [{ id: 1, name: 'Rice', stock: 4, reserved: 3 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('cancelling a pending order restores stock exactly once', () => {
  const product = { id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 10, stock: 6, reserved: 2 };
  // Match the line item shape assembled in routes/orders.js.
  const items = [{ id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty: 2 }];
  const db = {
    products: [product],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items, total: 20 }]
  };

  const before = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, items);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const result = orders.cancel(db, 1001, 'test cancellation');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 6, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 6, reserved: 2 });
  assert.equal(orders.cancel(db, 1001, 'repeat cancellation').ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 6, reserved: 2 });
});

test('inventory allows exactly the remaining sellable quantity and rejects more', () => {
  const products = [{ id: 1, name: 'Rice', stock: 4, reserved: 3 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});
