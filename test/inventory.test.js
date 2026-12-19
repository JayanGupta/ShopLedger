'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'SKU-1', name: 'Test Product', hsn: '1006', price: 10, stock, reserved };
}

function routeOrderItem(qty) {
  // This mirrors the item object constructed in routes/orders.js.
  return { id: 1, sku: 'SKU-1', name: 'Test Product', hsn: '1006', price: 10, qty };
}

test('CURRENT BEHAVIOUR: inventory.check allows qty equal to sellable stock but rejects above it', function () {
  const products = [product(1, 0)];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Test Product is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts zero quantity when sellable stock is one', function () {
  assert.deepEqual(inventory.check([product(1, 0)], [{ id: 1, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserved units reduce sellable stock and exact remainder is allowed', function () {
  const products = [product(4, 3)];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Test Product is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock once for route-shaped items', function () {
  const db = {
    products: [product(5, 2)],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 20,
      items: [routeOrderItem(2)]
    }]
  };
  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const result = orders.cancel(db, 1001, 'characterization');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const secondCancel = orders.cancel(db, 1001, 'duplicate cancellation');
  const afterSecondCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
  assert.equal(secondCancel.ok, false);
  assert.deepEqual(afterSecondCancel, afterCancel);
});

test('FIX EXPECTED BEHAVIOUR: exact sellable quantity is allowed and cancellation restores stock once', function () {
  const productForCheck = product(5, 2);
  assert.deepEqual(inventory.check([productForCheck], [{ id: 1, qty: 3 }]), { ok: true });
  assert.equal(inventory.check([productForCheck], [{ id: 1, qty: 4 }]).ok, false);

  const db = {
    products: [product(5, 2)],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 20,
      items: [routeOrderItem(2)]
    }]
  };
  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const result = orders.cancel(db, 1001, 'correct behavior');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const secondCancel = orders.cancel(db, 1001, 'duplicate cancellation');
  const afterSecondCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(result.ok, true);
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
  assert.equal(secondCancel.ok, false);
  assert.deepEqual(afterSecondCancel, afterCancel);
});
