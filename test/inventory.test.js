const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 8, sku: 'TEA', name: 'Tea', hsn: '0902', price: 50, stock, reserved };
}

function lineItem(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function balance(p) {
  return { stock: p.stock, reserved: p.reserved };
}

const oneAvailable = { ok: false, msg: 'Tea is out of stock (1 sellable available)' };

test('accepts the last unit', () => {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [lineItem(p, 1)]), { ok: true });
});

test('rejects two units when one is sellable', () => {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [lineItem(p, 2)]), oneAvailable);
});

test('a zero-unit stock check fits within available inventory', () => {
  const p = product(1, 0);
  assert.deepEqual(inventory.check([p], [lineItem(p, 0)]), { ok: true });
});

test('accepts only the sole unreserved unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [lineItem(p, 1)]), { ok: true });
  assert.deepEqual(inventory.check([p], [lineItem(p, 2)]), oneAvailable);
});

test('cancellation restores deducted stock and preserves reservations', () => {
  const p = product(7, 3);
  const order = { id: 101, status: 'pending', paymentMode: 'cash', items: [lineItem(p, 2)] };
  const db = { products: [p], orders: [order] };

  assert.deepEqual(balance(p), { stock: 7, reserved: 3 });
  inventory.reserve(db.products, order.items);
  assert.deepEqual(balance(p), { stock: 5, reserved: 3 });
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(balance(p), { stock: 7, reserved: 3 });
});

test('accepts the remaining sellable quantity across order lines', () => {
  const p = product(6, 2);
  assert.deepEqual(inventory.check([p], [lineItem(p, 4)]), { ok: true });
  assert.deepEqual(inventory.check([p], [lineItem(p, 1), lineItem(p, 3)]), { ok: true });
});

test('rejects order lines that together exceed sellable stock', () => {
  const p = product(6, 2);
  assert.equal(inventory.check([p], [lineItem(p, 2), lineItem(p, 3)]).ok, false);
});

test('cancelling twice restores each product exactly once', () => {
  const tea = product(6, 2);
  const rice = { id: 9, sku: 'RICE', name: 'Rice', hsn: '1006', price: 70, stock: 4, reserved: 1 };
  const items = [lineItem(tea, 1), lineItem(rice, 2), lineItem(tea, 2)];
  const order = { id: 102, status: 'pending', paymentMode: 'cash', items };
  const db = { products: [tea, rice], orders: [order] };
  const before = db.products.map(balance);

  inventory.reserve(db.products, items);
  assert.deepEqual(db.products.map(balance), [{ stock: 3, reserved: 2 }, { stock: 2, reserved: 1 }]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products.map(balance), before);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products.map(balance), before);
});
