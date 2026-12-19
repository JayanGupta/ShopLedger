const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0, id = 1) {
  return { id, sku: 'R-' + id, name: 'Rice', hsn: '1006', price: 640, stock, reserved };
}

// Match the line shape saved by routes/orders.js.
function line(product, qty) {
  const { id, sku, name, hsn, price } = product;
  return { id, sku, name, hsn, price, qty };
}

function counts({ stock, reserved }) {
  return { stock, reserved };
}

test('check allows the last unit', () => {
  const p = product(1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('check rejects two when only one is sellable', () => {
  const p = product(1);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('check rejects zero with one sellable', () => {
  const p = product(1);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, false);
});

test('check allows the one unreserved unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('cancelling a pending order restores stock and preserves reservations', () => {
  const p = product(6, 2);
  const order = { id: 101, status: 'pending', paymentMode: 'cash', items: [line(p, 2)] };
  const db = { products: [p], orders: [order] };

  assert.deepEqual(counts(p), { stock: 6, reserved: 2 });
  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(p), { stock: 4, reserved: 2 });
  assert.equal(orders.cancel(db, order.id, 'Customer request').ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(p), { stock: 6, reserved: 2 });
});

test('an order may take exactly the sellable quantity across repeated lines', () => {
  const p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 3)]).ok, true);
  assert.deepEqual(counts(p), { stock: 5, reserved: 2 });
});

test('the last unit can be sold and wholesale reservations stay protected', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  assert.equal(inventory.check([p], items).ok, true);
  inventory.reserve([p], items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  assert.equal(inventory.check([p], items).ok, false);
});

test('cancel restores every line exactly once, including repeated products', () => {
  const a = product(7, 2);
  const b = product(5, 1, 2);
  const order = {
    id: 102, status: 'pending', paymentMode: 'cash',
    items: [line(a, 1), line(b, 2), line(a, 2)]
  };
  const db = { products: [a, b], orders: [order] };
  const before = db.products.map(counts);
  inventory.reserve(db.products, order.items);
  assert.deepEqual(db.products.map(counts), [{ stock: 4, reserved: 2 }, { stock: 3, reserved: 1 }]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products.map(counts), before);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products.map(counts), before);
});
