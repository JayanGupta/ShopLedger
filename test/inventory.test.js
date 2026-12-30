'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(overrides) {
  return Object.assign({ id: 1, name: 'Test item', stock: 10, reserved: 3 }, overrides);
}

test('exact remaining sellable stock is allowed', () => {
  assert.deepStrictEqual(inventory.check([product()], [{ id: 1, qty: 7 }]), { ok: true });
});

test('quantity above remaining sellable stock is rejected', () => {
  const result = inventory.check([product()], [{ id: 1, qty: 8 }]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /7 sellable available/);
});

for (const qty of [0, -1, 1.5, NaN, Infinity, '2']) {
  test(`invalid quantity ${String(qty)} is rejected`, () => {
    const result = inventory.check([product()], [{ id: 1, qty }]);
    assert.equal(result.ok, false);
    assert.match(result.msg, /Invalid quantity/);
  });
}

test('unknown and missing product IDs are rejected cleanly', () => {
  assert.match(inventory.check([product()], [{ id: 9, qty: 1 }]).msg, /Unknown product 9/);
  assert.match(inventory.check([product()], [{ qty: 1 }]).msg, /Unknown product undefined/);
});

test('release supports id order items and restores physical stock', () => {
  const p = product({ stock: 4, reserved: 2 });
  inventory.release([p], [{ id: 1, qty: 3 }]);
  assert.equal(p.stock, 7);
  assert.equal(p.reserved, 2);
});

test('release preserves productId reservation behavior', () => {
  const p = product({ stock: 10, reserved: 3 });
  inventory.release([p], [{ productId: 1, qty: 2 }]);
  assert.equal(p.stock, 10);
  assert.equal(p.reserved, 1);
});

test('cancelling a pending order with id items restores stock', () => {
  const db = {
    products: [product({ stock: 4, reserved: 2 })],
    orders: [{ id: 77, status: 'pending', items: [{ id: 1, qty: 3 }], paymentMode: 'cash' }]
  };
  const result = orders.cancel(db, 77, 'test cancellation');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 7);
  assert.equal(db.products[0].reserved, 2);
});

test('cancelling a pending order with productId items restores stock and releases reservation', () => {
  const db = {
    products: [product({ stock: 4, reserved: 3 })],
    orders: [{ id: 78, status: 'pending', items: [{ productId: 1, qty: 2 }], paymentMode: 'cash' }]
  };
  const result = orders.cancel(db, 78, 'test cancellation');
  assert.equal(result.ok, true);
  assert.equal(db.products[0].stock, 6);
  assert.equal(db.products[0].reserved, 1);
});

test('a repeated cancellation is rejected without restoring stock twice', () => {
  const db = {
    products: [product({ stock: 4 })],
    orders: [{ id: 79, status: 'pending', items: [{ id: 1, qty: 3 }], paymentMode: 'cash' }]
  };
  assert.equal(orders.cancel(db, 79).ok, true);
  assert.equal(db.products[0].stock, 7);
  const second = orders.cancel(db, 79);
  assert.equal(second.ok, false);
  assert.match(second.error, /already cancelled/);
  assert.equal(db.products[0].stock, 7);
});
