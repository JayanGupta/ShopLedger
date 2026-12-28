'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 17,
    sku: 'STK-017',
    name: 'Sample Product',
    hsn: '1006',
    price: 100,
    stock: stock,
    reserved: reserved
  };
}

function lineItem(p, qty) {
  // Matches the fields constructed in routes/orders.js.
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    hsn: p.hsn,
    price: p.price,
    qty: qty
  };
}

test('inventory.check accepts qty equal to one sellable unit', function () {
  const p = product(1, 0);
  const result = inventory.check([p], [lineItem(p, 1)]);

  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty above sellable and accepts zero qty', function () {
  const p = product(1, 0);

  assert.deepEqual(inventory.check([p], [lineItem(p, 2)]), {
    ok: false,
    msg: 'Sample Product is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check([p], [lineItem(p, 0)]), { ok: true });
});

test('inventory.check accepts the exact stock minus reserved quantity', function () {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [lineItem(p, 1)]).ok, true);
});

test('orders.cancel restores stock after reserve', function () {
  const p = product(10, 2);
  const item = lineItem(p, 3);
  const db = {
    products: [p],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 300,
      items: [item]
    }]
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 1001, 'test cancellation');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 10, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 7, reserved: 2 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 10, reserved: 2 });
});

test('inventory.check allows exact sellable quantity but rejects more than sellable', function () {
  const oneLeft = product(1, 0);
  assert.equal(inventory.check([oneLeft], [lineItem(oneLeft, 1)]).ok, true);
  assert.equal(inventory.check([oneLeft], [lineItem(oneLeft, 2)]).ok, false);

  const mostlyReserved = product(4, 3);
  assert.equal(inventory.check([mostlyReserved], [lineItem(mostlyReserved, 1)]).ok, true);
  assert.equal(inventory.check([mostlyReserved], [lineItem(mostlyReserved, 2)]).ok, false);
});

test('orders.cancel restores reserved order stock exactly once', function () {
  const p = product(10, 2);
  const db = {
    products: [p],
    orders: [{
      id: 1002,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 300,
      items: [lineItem(p, 3)]
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 7, reserved: 2 });

  const firstCancel = orders.cancel(db, 1002, 'test cancellation');
  assert.equal(firstCancel.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 10, reserved: 2 });

  const secondCancel = orders.cancel(db, 1002, 'repeat cancellation');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 10, reserved: 2 });
});
