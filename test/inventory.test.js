'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('CURRENT BEHAVIOUR: inventory.check rejects qty above one sellable unit', function () {
  const result = inventory.check([{ id: 1, name: 'Item', stock: 1, reserved: 0 }], [{ id: 1, qty: 2 }]);
  assert.equal(result.ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty zero when one unit is sellable', function () {
  const result = inventory.check([{ id: 1, name: 'Item', stock: 1, reserved: 0 }], [{ id: 1, qty: 0 }]);
  assert.deepEqual(result, { ok: true });
});

test('inventory.check allows exactly the remaining sellable quantity', function () {
  const result = inventory.check([{ id: 1, name: 'Item', stock: 4, reserved: 3 }], [{ id: 1, qty: 1 }]);
  assert.deepEqual(result, { ok: true });
});

test('orders.cancel restores deducted stock exactly once', function () {
  const product = { id: 1, sku: 'SKU-1', name: 'Item', hsn: '1006', price: 10, stock: 8, reserved: 2 };
  const item = { id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty: 2 };
  const db = {
    products: [product],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', customerId: null, items: [item], total: 20 }]
  };

  inventory.reserve(db.products, [item]);
  assert.equal(product.stock, 6);
  const firstCancel = orders.cancel(db, 1001, 'test cancellation');
  assert.equal(firstCancel.ok, true);
  assert.equal(product.stock, 8);
  assert.equal(product.reserved, 2);

  const secondCancel = orders.cancel(db, 1001, 'duplicate cancellation');
  assert.equal(secondCancel.ok, false);
  assert.equal(product.stock, 8);
  assert.equal(product.reserved, 2);
});
