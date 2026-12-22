'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'TEST-1', name: 'Test Product', stock, reserved };
}

function routeLineItem(qty) {
  return {
    id: 1,
    sku: 'TEST-1',
    name: 'Test Product',
    hsn: '1006',
    price: 10,
    qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check allows buying the last sellable unit', () => {
  const result = inventory.check([product(1, 0)], [routeLineItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantity two when one is sellable', () => {
  const result = inventory.check([product(1, 0)], [routeLineItem(2)]);
  assert.equal(result.ok, false);
  assert.equal(result.msg, 'Test Product is out of stock (1 sellable available)');
});

test('CURRENT BEHAVIOUR: inventory.check accepts a zero quantity', () => {
  const result = inventory.check([product(1, 0)], [routeLineItem(0)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check allows the one unreserved unit', () => {
  const result = inventory.check([product(4, 3)], [routeLineItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: cancellation with route line items restores stock once', () => {
  const db = {
    products: [product(4, 3)],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      total: 10,
      items: [routeLineItem(1)]
    }]
  };
  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const result = orders.cancel(db, 1001, 'test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const secondCancel = orders.cancel(db, 1001, 'second attempt');
  const afterSecondCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.equal(result.ok, true);
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
  assert.equal(secondCancel.ok, false);
  assert.deepEqual(afterSecondCancel, afterCancel);
});

test('CORRECT BEHAVIOUR: inventory.check allows exactly sellable stock but rejects more', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [routeLineItem(1)]), { ok: true });
  assert.equal(inventory.check([product(1, 0)], [routeLineItem(2)]).ok, false);
  assert.deepEqual(inventory.check([product(4, 3)], [routeLineItem(1)]), { ok: true });
});

test('CORRECT BEHAVIOUR: cancelling a pending order restores stock exactly once', () => {
  const db = {
    products: [product(2, 0)],
    orders: [{
      id: 2001,
      status: 'pending',
      paymentMode: 'cash',
      total: 10,
      items: [routeLineItem(1)]
    }]
  };
  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const result = orders.cancel(db, 2001, 'test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const secondCancel = orders.cancel(db, 2001, 'second attempt');

  assert.deepEqual(before, { stock: 2, reserved: 0 });
  assert.deepEqual(afterReserve, { stock: 1, reserved: 0 });
  assert.equal(result.ok, true);
  assert.deepEqual(afterCancel, { stock: 2, reserved: 0 });
  assert.equal(secondCancel.ok, false);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    afterCancel
  );
});
