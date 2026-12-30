'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(overrides) {
  return Object.assign({ id: 1, name: 'Test item', stock: 10, reserved: 3 }, overrides);
}

test('CURRENT BEHAVIOUR: exact remaining sellable stock is allowed', () => {
  assert.deepStrictEqual(inventory.check([product()], [{ id: 1, qty: 7 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: quantity above remaining sellable stock is rejected', () => {
  const result = inventory.check([product()], [{ id: 1, qty: 8 }]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /7 sellable available/);
});

test('CURRENT BEHAVIOUR: sellable stock of one accepts quantity one', () => {
  assert.deepStrictEqual(inventory.check([product({ stock: 1, reserved: 0 })], [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: sellable stock of one rejects quantity two', () => {
  assert.equal(inventory.check([product({ stock: 1, reserved: 0 })], [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: sellable stock of one rejects quantity zero', () => {
  const result = inventory.check([product({ stock: 1, reserved: 0 })], [{ id: 1, qty: 0 }]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /Invalid quantity/);
});

test('CURRENT BEHAVIOUR: stock four with three reserved exposes exactly one sellable unit', () => {
  const p = product({ stock: 4, reserved: 3 });
  assert.deepStrictEqual(inventory.check([p], [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([p], [{ id: 1, qty: 2 }]).ok, false);
});

for (const qty of [0, -1, 1.5, NaN, Infinity, '2']) {
  test(`CURRENT BEHAVIOUR: invalid quantity ${String(qty)} is rejected`, () => {
    const result = inventory.check([product()], [{ id: 1, qty }]);
    assert.equal(result.ok, false);
    assert.match(result.msg, /Invalid quantity/);
  });
}

test('CURRENT BEHAVIOUR: unknown and missing product IDs are rejected cleanly', () => {
  assert.match(inventory.check([product()], [{ id: 9, qty: 1 }]).msg, /Unknown product 9/);
  assert.match(inventory.check([product()], [{ qty: 1 }]).msg, /Unknown product undefined/);
});

test('CURRENT BEHAVIOUR: release supports id order items and restores physical stock', () => {
  const p = product({ stock: 4, reserved: 2 });
  inventory.release([p], [{ id: 1, qty: 3 }]);
  assert.equal(p.stock, 7);
  assert.equal(p.reserved, 2);
});

test('CURRENT BEHAVIOUR: release preserves productId reservation behavior', () => {
  const p = product({ stock: 10, reserved: 3 });
  inventory.release([p], [{ productId: 1, qty: 2 }]);
  assert.equal(p.stock, 10);
  assert.equal(p.reserved, 1);
});

test('CURRENT BEHAVIOUR: reserve then cancel restores a pending order once', () => {
  const lineItem = { id: 1, sku: 'TEST-001', name: 'Test item', hsn: '1006', price: 10, qty: 1 };
  const db = {
    products: [product({ stock: 4, reserved: 3 })],
    orders: [{ id: 77, status: 'pending', items: [lineItem], paymentMode: 'cash' }]
  };
  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  inventory.reserve(db.products, [lineItem]);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  const result = orders.cancel(db, 77, 'test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const second = orders.cancel(db, 77, 'repeat cancellation');
  const afterSecondCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepStrictEqual(before, { stock: 4, reserved: 3 });
  assert.deepStrictEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepStrictEqual(afterCancel, { stock: 4, reserved: 3 });
  assert.equal(second.ok, false);
  assert.match(second.error, /already cancelled/);
  assert.deepStrictEqual(afterSecondCancel, afterCancel);
});

test('CURRENT BEHAVIOUR: cancelling a pending order with productId items restores stock and releases reservation', () => {
  const db = {
    products: [product({ stock: 4, reserved: 3 })],
    orders: [{ id: 78, status: 'pending', items: [{ productId: 1, qty: 2 }], paymentMode: 'cash' }]
  };
  const result = orders.cancel(db, 78, 'test cancellation');
  assert.equal(result.ok, true);
  assert.equal(db.products[0].stock, 6);
  assert.equal(db.products[0].reserved, 1);
});

test('CURRENT BEHAVIOUR: a repeated cancellation is rejected without restoring stock twice', () => {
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
