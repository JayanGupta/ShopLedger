'use strict';

const test = require('node:test');
const assert = require('node:assert');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', hsn: '1006', price: 10, stock, reserved };
}

function orderLine(p, qty) {
  // Match the line-item shape constructed by routes/orders.js.
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('FIXED BEHAVIOUR: check accepts qty 1 when sellable stock is 1', function () {
  const p = product(1, 0);
  assert.deepStrictEqual(inventory.check([p], [orderLine(p, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: check rejects qty 2 when sellable stock is 1', function () {
  const p = product(1, 0);
  assert.deepStrictEqual(inventory.check([p], [orderLine(p, 2)]), {
    ok: false,
    msg: 'Test product is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: check accepts qty 0 when sellable stock is 1', function () {
  const p = product(1, 0);
  assert.deepStrictEqual(inventory.check([p], [orderLine(p, 0)]), { ok: true });
});

test('FIXED BEHAVIOUR: check accepts the full remaining sellable quantity', function () {
  const p = product(4, 3);
  assert.deepStrictEqual(inventory.check([p], [orderLine(p, 1)]), { ok: true });
});

test('FIXED BEHAVIOUR: pending order cancellation restores stock once', function () {
  const p = product(4, 3);
  const line = orderLine(p, 1);
  const db = {
    products: [p],
    orders: [{ id: 101, status: 'pending', paymentMode: 'cash', items: [line] }]
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, [line]);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 101, 'characterization');
  const afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepStrictEqual(before, { stock: 4, reserved: 3 });
  assert.deepStrictEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.order.status, 'cancelled');
  assert.deepStrictEqual(afterCancel, { stock: 4, reserved: 3 });
  assert.strictEqual(orders.cancel(db, 101, 'duplicate').ok, false);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});

test('exact sellable quantity is accepted and cancelling once restores stock once', function () {
  const p = product(4, 3);
  const line = orderLine(p, 1);
  const db = {
    products: [p],
    orders: [{ id: 102, status: 'pending', paymentMode: 'cash', items: [line] }]
  };

  assert.deepStrictEqual(inventory.check(db.products, [line]), { ok: true });
  inventory.reserve(db.products, [line]);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });

  assert.strictEqual(orders.cancel(db, 102, 'characterization').ok, true);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
  assert.strictEqual(orders.cancel(db, 102, 'duplicate').ok, false);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});
