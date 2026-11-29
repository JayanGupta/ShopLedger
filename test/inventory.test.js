'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('exact sellable quantity is allowed and cancellation restores stock exactly once', function () {
  const p = product(4, 2);
  const items = [line(p, 1), line(p, 1)];
  assert.deepEqual(inventory.check([p], [line(p, 2)]), { ok: true });
  assert.equal(inventory.check([p], [line(p, 3)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 1)]).ok, false);
  assert.deepEqual(inventory.check([p], items), { ok: true });
  inventory.reserve([p], items);
  assert.equal(p.stock, 2);
  const db = { products: [p], orders: [{ id: 1, status: 'pending', paymentMode: 'cash', items: items }] };
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.equal(p.stock, 4);
  assert.equal(p.reserved, 2);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.equal(p.stock, 4);
  assert.equal(p.reserved, 2);
});

function product(stock, reserved) {
  return {
    id: 1,
    sku: 'TEST-001',
    name: 'Test rice',
    hsn: '1006',
    price: 100,
    stock: stock,
    reserved: reserved
  };
}

// Match the stored line shape in routes/orders.js; there is no productId.
function line(p, qty) {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    hsn: p.hsn,
    price: p.price,
    qty: qty
  };
}

test('sellable 1 accepts qty 1', function () {
  const p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [line(p, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: sellable 1 rejects qty 2', function () {
  const p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [line(p, 2)]), {
    ok: false,
    msg: 'Test rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: sellable 1 accepts qty 0', function () {
  const p = product(1, 0);
  assert.equal(inventory.getSellableStock(p), 1);
  // Direct library call: the HTTP route would normalize qty 0 to 1.
  assert.deepEqual(inventory.check([p], [line(p, 0)]), { ok: true });
});

test('stock 4 reserved 3 accepts qty 1', function () {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [line(p, 1)]), { ok: true });
});

test('pending cancellation restores deducted stock', function (t) {
  const p = product(8, 3);
  const items = [line(p, 2)];
  const db = { products: [p], orders: [] };
  const snapshots = [{ stage: 'before order', stock: p.stock, reserved: p.reserved }];

  assert.deepEqual(inventory.check(db.products, items), { ok: true });
  inventory.reserve(db.products, items);
  snapshots.push({ stage: 'after reserve', stock: p.stock, reserved: p.reserved });

  // Assemble the pending order in memory; do not invoke routes or persistence.
  const order = {
    id: 1001,
    date: '01/01/2022',
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'pending',
    items: items,
    coupon: '',
    subtotal: 200,
    discount: 0,
    tax: 10,
    total: 210
  };
  db.orders.push(order);

  const result = orders.cancel(db, order.id, 'Characterization test');
  snapshots.push({ stage: 'after cancel', stock: p.stock, reserved: p.reserved });

  assert.equal(result.ok, true);
  assert.equal(result.order, order);
  assert.equal(order.status, 'cancelled');
  assert.equal(order.cancelReason, 'Characterization test');
  assert.deepEqual(snapshots, [
    { stage: 'before order', stock: 8, reserved: 3 },
    { stage: 'after reserve', stock: 6, reserved: 3 },
    { stage: 'after cancel', stock: 8, reserved: 3 }
  ]);
  t.diagnostic(JSON.stringify(snapshots));
});
