const test = require('node:test');
const assert = require('node:assert').strict;
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function products() {
  return [{ id: 1, stock: 7, reserved: 2 }];
}

test('sale of all five sellable units', () => {
  assert.equal(inventory.check(products(), [{ id: 1, qty: 5 }]).ok, true);
});

test('duplicate lines requesting six sellable units', () => {
  const cart = [{ id: 1, qty: 3 }, { id: 1, qty: 3 }];
  assert.equal(inventory.check(products(), cart).ok, false);
});

test('cancelling a sale with repeated lines restores stock only once', () => {
  const db = { products: products(), nextOrderId: 1, orders: [] };
  const items = [{ id: 1, qty: 2 }, { id: 1, qty: 1 }];
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  const order = orders.add(db, { items });
  assert.deepEqual(db.products, [{ id: 1, stock: 4, reserved: 2 }]);
  assert.equal(orders.cancel(db, order.id, 'Returned').ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(db.products, products());
  const afterCancellation = structuredClone(db);
  assert.equal(orders.cancel(db, order.id, 'Retry').ok, false);
  assert.deepEqual(db, afterCancellation);
});

test('release of a productId line preserves wholesale holds', () => {
  const stock = products();
  inventory.release(stock, [{ productId: 1, qty: 1 }]);
  assert.deepEqual(stock, [{ id: 1, stock: 8, reserved: 2 }]);
});


test('inventory accepts only positive whole quantities', () => {
  for (const qty of [0, -1, 1.5, '2x', true, null, [1]]) {
    assert.equal(inventory.check(products(), [{ id: 1, qty }]).ok, false);
  }
  assert.equal(inventory.check(products(), [{ id: 1, qty: '2' }]).ok, true);
});
