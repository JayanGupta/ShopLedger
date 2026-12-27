const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', hsn: '1006', price: 10, stock, reserved };
}

function orderLine(qty) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', hsn: '1006', price: 10, qty };
}

test('CURRENT BEHAVIOUR: inventory.check allows the last unit', () => {
  assert.equal(inventory.check([product(1, 0)], [orderLine(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check rejects above stock and accepts zero quantity', () => {
  assert.equal(inventory.check([product(1, 0)], [orderLine(2)]).ok, false);
  assert.equal(inventory.check([product(1, 0)], [orderLine(0)]).ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check applies reserved stock to sellable quantity', () => {
  assert.equal(inventory.check([product(4, 3)], [orderLine(1)]).ok, true);
  assert.equal(inventory.check([product(4, 3)], [orderLine(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancellation restores physical stock and preserves reservations', () => {
  const p = product(4, 3);
  const db = {
    products: [p],
    orders: [{ id: 11, status: 'pending', paymentMode: 'cash', items: [orderLine(1)] }]
  };
  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const cancelled = orders.cancel(db, 11, 'test');
  const afterCancel = { stock: p.stock, reserved: p.reserved };
  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.equal(cancelled.ok, true);
  assert.deepEqual(afterCancel, before);
  assert.equal(orders.cancel(db, 11).ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, afterCancel);
});

test('Available stock permits the exact sellable quantity and rejects larger quantities', () => {
  const p = product(6, 2);
  assert.equal(inventory.check([p], [orderLine(4)]).ok, true);
  assert.equal(inventory.check([p], [orderLine(5)]).ok, false);
  assert.equal(inventory.check([product(3, 3)], [orderLine(1)]).ok, false);
});

test('Repeated lines share one sellable quantity per product', () => {
  const p = product(6, 2);
  assert.equal(inventory.check([p], [orderLine(2), orderLine(2)]).ok, true);
  assert.equal(inventory.check([p], [orderLine(2), orderLine(3)]).ok, false);
  assert.deepEqual(p, product(6, 2));
});

test('Cancelling a pending order restores stock exactly once', () => {
  const p = product(6, 3);
  const db = {
    products: [p],
    orders: [{ id: 12, status: 'pending', paymentMode: 'cash', items: [orderLine(2), orderLine(1)] }]
  };
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 12, 'test').ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 6, reserved: 3 });
  assert.equal(orders.cancel(db, 12, 'again').ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 6, reserved: 3 });
});
