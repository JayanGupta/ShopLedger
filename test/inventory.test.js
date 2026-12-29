const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 9,
    sku: 'SKU-9',
    name: 'Test Product',
    hsn: '1006',
    price: 10,
    stock,
    reserved
  };
}

function routeItem(qty) {
  return {
    id: 9,
    sku: 'SKU-9',
    name: 'Test Product',
    hsn: '1006',
    price: 10,
    qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check accepts quantity equal to sellable stock', () => {
  const result = inventory.check([product(1, 0)], [routeItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantity above sellable stock', () => {
  const result = inventory.check([product(1, 0)], [routeItem(2)]);
  assert.equal(result.ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check accepts a zero quantity', () => {
  const result = inventory.check([product(1, 0)], [routeItem(0)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check allows the last unit when stock 4 has 3 reserved', () => {
  const result = inventory.check([product(4, 3)], [routeItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores the deducted stock', () => {
  const p = product(5, 2);
  const item = routeItem(1);
  const db = {
    products: [p],
    orders: [{
      id: 77,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 10,
      items: [item]
    }]
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 77, 'test cancellation');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.equal(result.ok, true);
  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
});
test('Inventory permits selling exactly the remaining sellable quantity', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [routeItem(1)]), { ok: true });
  assert.deepEqual(inventory.check([product(4, 3)], [routeItem(1)]), { ok: true });
  assert.equal(inventory.check([product(1, 0)], [routeItem(2)]).ok, false);
});

test('Cancelling an order restores stock exactly once', () => {
  const p = product(5, 2);
  const db = {
    products: [p],
    orders: [{
      id: 78,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 10,
      items: [routeItem(1)]
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 2 });

  const cancelled = orders.cancel(db, 78, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 2 });

  const secondCancel = orders.cancel(db, 78, 'repeat cancellation');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 5, reserved: 2 });
});
