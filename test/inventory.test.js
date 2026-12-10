const assert = require('node:assert/strict');
const test = require('node:test');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock = 1, reserved = 0) {
  return { id: 1, sku: 'RICE-01', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function lineItem({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function counts({ stock, reserved }) {
  return { stock, reserved };
}

test('checking exactly one sellable unit accepts the sale', () => {
  const rice = product();
  assert.equal(inventory.getSellableStock(rice), 1);
  assert.deepEqual(inventory.check([rice], [lineItem(rice, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: checking two units rejects a sale with one sellable', () => {
  const rice = product();
  assert.deepEqual(inventory.check([rice], [lineItem(rice, 2)]), {
    ok: false, msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: checking zero units passes with one sellable', () => {
  const rice = product();
  assert.deepEqual(inventory.check([rice], [lineItem(rice, 0)]), { ok: true });
});

test('three reserved units leave one unit available for checkout', () => {
  const rice = product(4, 3);
  assert.equal(inventory.getSellableStock(rice), 1);
  assert.equal(inventory.check([rice], [lineItem(rice, 1)]).ok, true);
  assert.equal(inventory.check([rice], [lineItem(rice, 2)]).ok, false);
});

test('cancelling a pending order restores stock and preserves reservations', () => {
  const rice = product(4, 3);
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [lineItem(rice, 1)] };
  const db = { products: [rice], orders: [order] };
  assert.deepEqual(counts(rice), { stock: 4, reserved: 3 });

  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(rice), { stock: 3, reserved: 3 });

  const result = orders.cancel(db, order.id, 'Test cancellation');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(counts(rice), { stock: 4, reserved: 3 });
});

test('checkout can sell the last unit without consuming wholesale reservations', () => {
  const rice = product(4, 3);
  const items = [lineItem(rice, 1)];
  assert.equal(inventory.check([rice], items).ok, true);
  inventory.reserve([rice], items);
  assert.deepEqual(counts(rice), { stock: 3, reserved: 3 });
  assert.equal(inventory.getSellableStock(rice), 0);
  assert.equal(inventory.check([rice], items).ok, false);
});

test('checkout checks the combined demand of repeated product lines', () => {
  const rice = product(4, 1);
  assert.equal(inventory.check([rice], [lineItem(rice, 1), lineItem(rice, 2)]).ok, true);
  assert.equal(inventory.check([rice], [lineItem(rice, 2), lineItem(rice, 2)]).ok, false);
  assert.deepEqual(counts(rice), { stock: 4, reserved: 1 });
});

test('cancellation restores every order line exactly once', () => {
  const rice = product(7, 2);
  const tea = { ...product(5, 1), id: 2, sku: 'TEA-01', name: 'Tea', hsn: '0902' };
  const order = {
    id: 1001, status: 'pending', paymentMode: 'cash',
    items: [lineItem(rice, 2), lineItem(tea, 1), lineItem(rice, 1)]
  };
  const db = { products: [rice, tea], orders: [order] };

  inventory.reserve(db.products, order.items);
  assert.deepEqual(db.products.map(counts), [{ stock: 4, reserved: 2 }, { stock: 4, reserved: 1 }]);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products.map(counts), [{ stock: 7, reserved: 2 }, { stock: 5, reserved: 1 }]);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products.map(counts), [{ stock: 7, reserved: 2 }, { stock: 5, reserved: 1 }]);
});
