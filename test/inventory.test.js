'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function orderDb() {
  return {
    products: [{ id: 1, sku: 'SKU-1', name: 'Test Product', hsn: '1006', price: 10, stock: 5, reserved: 2 }],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 10,
      items: [{ id: 1, sku: 'SKU-1', name: 'Test Product', hsn: '1006', price: 10, qty: 2 }]
    }]
  };
}

test('CURRENT BEHAVIOUR: inventory.check allows exactly sellable stock and rejects qty 2', () => {
  const products = [{ id: 1, name: 'Last Unit', stock: 1, reserved: 0 }];

  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check allows qty 0 when sellable stock is 1', () => {
  const products = [{ id: 1, name: 'Last Unit', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock 4 reserved 3 allows its one sellable unit', () => {
  const products = [{ id: 1, name: 'Held Stock', stock: 4, reserved: 3 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending route-shaped order restores stock once', () => {
  const db = orderDb();
  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const result = orders.cancel(db, 1001, 'test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });

  const secondCancel = orders.cancel(db, 1001, 'duplicate cancellation');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, afterCancel);
});

test('FIXED BEHAVIOUR: inventory.check allows exactly the remaining sellable quantity but never more', () => {
  const products = [{ id: 1, name: 'Last Unit', stock: 4, reserved: 3 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('FIXED BEHAVIOUR: cancelling a pending order restores physical stock exactly once', () => {
  const db = orderDb();
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 3, reserved: 2 });

  const result = orders.cancel(db, 1001, 'test cancellation');
  assert.equal(result.ok, true);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });

  const secondCancel = orders.cancel(db, 1001, 'duplicate cancellation');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });
});
