'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'STK-007', name: 'Stock Item', hsn: '1006', price: 10, stock, reserved };
}

function routeLine(qty) {
  return { id: 7, sku: 'STK-007', name: 'Stock Item', hsn: '1006', price: 10, qty };
}

test('FIXED BEHAVIOUR: inventory.check allows exact sellable stock and rejects more', () => {
  const products = [product(1, 0)];

  assert.deepEqual(inventory.check(products, [routeLine(1)]), { ok: true });
  assert.deepEqual(inventory.check(products, [routeLine(2)]), {
    ok: false,
    msg: 'Stock Item is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check(products, [routeLine(0)]), { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check applies the sellable boundary after reserved units', () => {
  const products = [product(4, 3)];

  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.deepEqual(inventory.check(products, [routeLine(1)]), { ok: true });
  assert.equal(inventory.check(products, [routeLine(2)]).ok, false);
  assert.deepEqual(inventory.check(products, [routeLine(0)]), { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a pending route-shaped order restores stock exactly once', () => {
  const db = {
    products: [product(4, 1)],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 20,
      items: [routeLine(2)]
    }]
  };
  const snapshots = {
    beforeOrder: { stock: db.products[0].stock, reserved: db.products[0].reserved }
  };

  inventory.reserve(db.products, db.orders[0].items);
  snapshots.afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  const cancelled = orders.cancel(db, 1001, 'test cancellation');
  snapshots.afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const secondCancel = orders.cancel(db, 1001, 'duplicate cancellation');
  snapshots.afterSecondCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.equal(secondCancel.ok, false);
  assert.equal(secondCancel.error, 'Order #1001 is already cancelled');
  assert.deepEqual(snapshots, {
    beforeOrder: { stock: 4, reserved: 1 },
    afterReserve: { stock: 2, reserved: 1 },
    afterCancel: { stock: 4, reserved: 1 },
    afterSecondCancel: { stock: 4, reserved: 1 }
  });
});

test('A customer can buy exactly the remaining sellable quantity, but not more', () => {
  const products = [product(1, 0)];

  assert.deepEqual(inventory.check(products, [routeLine(1)]), { ok: true });
  assert.equal(inventory.check(products, [routeLine(2)]).ok, false);
});

test('Cancelling a pending order restores physical stock exactly once', () => {
  const db = {
    products: [product(4, 1)],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 20,
      items: [routeLine(2)]
    }]
  };
  const beforeOrder = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const cancelled = orders.cancel(db, 1001, 'test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const secondCancel = orders.cancel(db, 1001, 'duplicate cancellation');
  const afterSecondCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.equal(cancelled.ok, true);
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ beforeOrder, afterReserve, afterCancel, afterSecondCancel }, {
    beforeOrder: { stock: 4, reserved: 1 },
    afterReserve: { stock: 2, reserved: 1 },
    afterCancel: { stock: 4, reserved: 1 },
    afterSecondCancel: { stock: 4, reserved: 1 }
  });
});
