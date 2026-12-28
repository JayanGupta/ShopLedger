const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('CURRENT BEHAVIOUR: inventory.check allows qty 1 when one unit is sellable', () => {
  const products = [{ id: 1, name: 'Tea', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 and accepts qty 0 with one sellable unit', () => {
  const products = [{ id: 1, name: 'Tea', stock: 1, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: 0 }]).ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check allows the one unreserved unit when stock is 4 and reserved is 3', () => {
  const products = [{ id: 1, name: 'Tea', stock: 4, reserved: 3 }];
  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
});

test('CURRENT BEHAVIOUR: cancelling a pending route-shaped order restores stock exactly once', () => {
  const db = {
    products: [{ id: 1, sku: 'TEA-1', name: 'Tea', hsn: '0902', price: 100, stock: 5, reserved: 2 }],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      items: [{ id: 1, sku: 'TEA-1', name: 'Tea', hsn: '0902', price: 100, qty: 2 }]
    }]
  };

  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const result = orders.cancel(db, 1001, 'test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(result.ok, true);
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, afterCancel);
});

test('inventory.check allows exactly the remaining sellable quantity and rejects more', () => {
  const products = [{ id: 1, name: 'Tea', stock: 4, reserved: 3 }];
  assert.equal(inventory.check(products, [{ id: 1, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
});

test('cancelling a pending route-shaped order restores stock exactly once', () => {
  const db = {
    products: [{ id: 1, sku: 'TEA-1', name: 'Tea', hsn: '0902', price: 100, stock: 5, reserved: 2 }],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      items: [{ id: 1, sku: 'TEA-1', name: 'Tea', hsn: '0902', price: 100, qty: 2 }]
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 3, reserved: 2 });
  assert.equal(orders.cancel(db, 1001, 'test cancellation').ok, true);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });
});
