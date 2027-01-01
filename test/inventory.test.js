const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function makeProduct(stock, reserved) {
  return { id: 7, sku: 'GRN-007', name: 'Test product', hsn: '1006', price: 50, stock, reserved };
}

function makeOrderItem(qty) {
  return { id: 7, sku: 'GRN-007', name: 'Test product', hsn: '1006', price: 50, qty };
}

test('CURRENT BEHAVIOUR: inventory.check accepts qty equal to one sellable unit', () => {
  const result = inventory.check([makeProduct(1, 0)], [makeOrderItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty greater than sellable stock', () => {
  const result = inventory.check([makeProduct(1, 0)], [makeOrderItem(2)]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /out of stock/);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty zero', () => {
  const result = inventory.check([makeProduct(1, 0)], [makeOrderItem(0)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check accepts the last unreserved unit', () => {
  const result = inventory.check([makeProduct(4, 3)], [makeOrderItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock and preserves reservations', () => {
  const product = makeProduct(6, 2);
  const item = makeOrderItem(2);
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 100,
      items: [item]
    }]
  };

  const before = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const cancelled = orders.cancel(db, 1001, 'test cancellation');
  const afterCancel = { stock: product.stock, reserved: product.reserved };
  const cancelledAgain = orders.cancel(db, 1001, 'repeat cancellation');

  assert.deepEqual(before, { stock: 6, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.deepEqual(afterCancel, { stock: 6, reserved: 2 });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelledAgain.ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, afterCancel);
});

test('inventory.check permits buying exactly all remaining sellable stock', () => {
  const result = inventory.check([makeProduct(4, 3)], [makeOrderItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('orders.cancel restores order stock exactly once', () => {
  const product = makeProduct(6, 2);
  const db = {
    products: [product],
    orders: [{
      id: 1002,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 100,
      items: [makeOrderItem(2)]
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 2 });
  assert.equal(orders.cancel(db, 1002, 'test cancellation').ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 6, reserved: 2 });
  assert.equal(orders.cancel(db, 1002, 'repeat cancellation').ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, { stock: 6, reserved: 2 });
});
