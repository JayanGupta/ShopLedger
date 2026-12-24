'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 11, sku: 'SPC-001', name: 'Byadgi Chilli Powder', hsn: '0904', price: 220, stock, reserved };
}

test('FIXED BEHAVIOUR: inventory.check accepts buying the last sellable unit', () => {
  const result = inventory.check([product(1, 0)], [{ id: 11, qty: 1 }]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantity two when sellable stock is one', () => {
  const result = inventory.check([product(1, 0)], [{ id: 11, qty: 2 }]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /out of stock/);
});

test('CURRENT BEHAVIOUR: inventory.check accepts quantity zero when sellable stock is one', () => {
  const result = inventory.check([product(1, 0)], [{ id: 11, qty: 0 }]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: stock four with three reserved allows the remaining unit', () => {
  const result = inventory.check([product(4, 3)], [{ id: 11, qty: 1 }]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a pending route-shaped order restores stock once', () => {
  const p = product(4, 3);
  const lineItem = {
    id: p.id,
    sku: p.sku,
    name: p.name,
    hsn: p.hsn,
    price: p.price,
    qty: 1
  };
  const order = {
    id: 77,
    status: 'pending',
    paymentMode: 'cash',
    items: [lineItem],
    total: 220
  };
  const db = { products: [p], orders: [order], customers: [] };
  const before = { stock: p.stock, reserved: p.reserved };

  inventory.reserve(db.products, order.items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const cancelled = orders.cancel(db, order.id, 'test cancellation');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });

  const duplicateCancel = orders.cancel(db, order.id, 'duplicate');
  assert.equal(duplicateCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, afterCancel);
});

test('Correct behaviour: exact sellable quantity passes and cancellation restores stock exactly once', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [{ id: 11, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check([product(4, 3)], [{ id: 11, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([product(4, 3)], [{ id: 11, qty: 2 }]).ok, false);

  const p = product(4, 3);
  const order = {
    id: 78,
    status: 'pending',
    paymentMode: 'cash',
    items: [{ id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: 1 }],
    total: 220
  };
  const db = { products: [p], orders: [order], customers: [] };
  inventory.reserve(db.products, order.items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });

  const cancelled = orders.cancel(db, order.id, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });

  const duplicateCancel = orders.cancel(db, order.id, 'duplicate');
  assert.equal(duplicateCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});
