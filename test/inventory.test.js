'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 11, sku: 'TEA-11', name: 'Tea', hsn: '0902', price: 100, stock, reserved };
}

function item(qty) {
  return { id: 11, sku: 'TEA-11', name: 'Tea', hsn: '0902', price: 100, qty };
}

test('FIXED BEHAVIOUR: inventory.check allows qty 1 when sellable stock is 1', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [item(1)]), { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [item(2)]);

  assert.equal(result.ok, false);
  assert.equal(result.msg, 'Tea is out of stock (1 sellable available)');
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [item(0)]), { ok: true });
});

test('FIXED BEHAVIOUR: stock 4 reserved 3 allows qty 1 as last sellable unit', () => {
  assert.deepEqual(inventory.check([product(4, 3)], [item(1)]), { ok: true });
});

test('FIXED BEHAVIOUR: cancelling a pending order restores stock exactly once', () => {
  const db = {
    products: [product(10, 2)],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 300,
      items: [item(3)]
    }],
    customers: []
  };
  const snapshots = {
    before: { stock: db.products[0].stock, reserved: db.products[0].reserved }
  };

  inventory.reserve(db.products, db.orders[0].items);
  snapshots.afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const result = orders.cancel(db, 1001, 'test cancellation');
  snapshots.afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const secondCancel = orders.cancel(db, 1001, 'second cancellation');
  snapshots.afterSecondCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.equal(result.ok, true);
  assert.equal(secondCancel.ok, false);
  assert.deepEqual(snapshots, {
    before: { stock: 10, reserved: 2 },
    afterReserve: { stock: 7, reserved: 2 },
    afterCancel: { stock: 10, reserved: 2 },
    afterSecondCancel: { stock: 10, reserved: 2 }
  });
});
