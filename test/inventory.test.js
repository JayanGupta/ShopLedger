const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('Selling all unreserved units and cancelling restores the original stock', () => {
  const products = [{ id: 7, stock: 5, reserved: 2 }];
  const items = [{ id: 7, qty: 3 }];
  assert.equal(inventory.check(products, items).ok, true);
  inventory.reserve(products, items);
  assert.equal(inventory.getSellableStock(products[0]), 0);
  assert.equal(inventory.check(products, items).ok, false);
  inventory.release(products, items);
  assert.deepEqual(products, [{ id: 7, stock: 5, reserved: 2 }]);
});

test('Repeated product lines cannot consume reserved stock', () => {
  const products = [{ id: 1, stock: 4, reserved: 1 }];
  const line = { id: 1, qty: 2 };
  assert.equal(inventory.check(products, [line, line]).ok, false);
});

test('The final sellable unit can be sold with or without reservations', () => {
  for (const product of [{ id: 1, stock: 1, reserved: 0 }, { id: 2, stock: 4, reserved: 3 }]) {
    assert.equal(inventory.getSellableStock(product), 1);
    assert.equal(inventory.check([product], [{ id: product.id, qty: 1 }]).ok, true);
    assert.equal(inventory.check([product], [{ id: product.id, qty: 2 }]).ok, false);
  }
});

test('Cancelling #1007 restores both products exactly once', () => {
  const products = [{ id: 1, stock: 1, reserved: 0 }, { id: 4, stock: 8, reserved: 3 }];
  const items = [{ id: 1, qty: 2 }, { id: 4, qty: 2 }];
  const db = { products, orders: [{ id: 1007, status: 'pending', items }] };
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(products.map(p => [p.stock, p.reserved]), [[3, 0], [10, 3]]);
});
