const test = require('node:test');
const assert = require('node:assert').strict;
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 80, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function check(p, qty) {
  return inventory.check([p], [line(p, qty)]).ok;
}

test('Allows last unit', () => {
  assert.equal(check(product(1, 0), 1), true);
});

test('CURRENT BEHAVIOUR: rejects two when one remains', () => {
  assert.equal(check(product(1, 0), 2), false);
});

test('Rejects zero quantity', () => {
  assert.equal(check(product(1, 0), 0), false);
});

test('Allows only the last unreserved unit', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(check(p, 1), true);
  assert.equal(check(p, 2), false);
});

test('Pending cancellation restores physical stock', () => {
  const p = product(6, 3);
  const counts = () => [p.stock, p.reserved];
  const db = { products: [p], orders: [] };
  const items = [line(p, 2)];
  assert.deepEqual(counts(), [6, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(), [4, 3]);
  db.orders.push({ id: 42, status: 'pending', paymentMode: 'cash', items });
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(counts(), [6, 3]);
});

test('Selling all available units and cancelling restores stock exactly once', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 7, status: 'pending', items }] };
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(check(p, 1), false);
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});

test('Repeated lines share one sellable limit', () => {
  const p = product(6, 3);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 1)]).ok, true);
});

test('Cancellation restores every product without releasing wholesale holds', () => {
  const products = [product(8, 2), { ...product(9, 4), id: 2, sku: 'R2' }];
  const items = [line(products[0], 2), line(products[1], 3)];
  const db = { products, orders: [{ id: 8, status: 'pending', items }] };
  inventory.reserve(products, items);
  assert.equal(orders.cancel(db, 8).ok, true);
  assert.deepEqual(products.map(p => [p.stock, p.reserved]), [[8, 2], [9, 4]]);
});
