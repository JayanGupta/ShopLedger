const test = require('node:test');
const assert = require('node:assert').strict;
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function tea(stock, reserved) {
  return { id: 11, sku: 'TEA-250', name: 'Tea', hsn: '0902', price: 80, stock, reserved };
}

function lineItem(product, qty) {
  const { id, sku, name, hsn, price } = product;
  return { id, sku, name, hsn, price, qty };
}

function stockLevels({ stock, reserved }) {
  return { stock, reserved };
}

test('CURRENT BEHAVIOUR: check accepts the last sellable unit', () => {
  const product = tea(1, 0);
  assert.equal(inventory.check([product], [lineItem(product, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: check rejects two units when one is sellable', () => {
  const product = tea(1, 0);
  assert.deepEqual(inventory.check([product], [lineItem(product, 2)]), {
    ok: false, msg: 'Tea is out of stock (1 sellable available)'
  });
});

test('check rejects a zero quantity even when a unit is sellable', () => {
  const product = tea(1, 0);
  assert.equal(inventory.check([product], [lineItem(product, 0)]).ok, false);
});

test('CURRENT BEHAVIOUR: only one of four units can be sold when three are reserved', () => {
  const product = tea(4, 3);
  assert.equal(inventory.getSellableStock(product), 1);
  assert.equal(inventory.check([product], [lineItem(product, 1)]).ok, true);
  assert.equal(inventory.check([product], [lineItem(product, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: split lines cannot exceed the sellable stock', () => {
  const product = tea(4, 1);
  const items = [lineItem(product, 2), lineItem(product, 2)];
  assert.equal(inventory.getSellableStock(product), 3);
  assert.equal(inventory.check([product], items).ok, false);
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores the deducted stock', () => {
  const product = tea(7, 3);
  const db = { products: [product], orders: [] };
  const items = [lineItem(product, 2)];
  assert.deepEqual(stockLevels(product), { stock: 7, reserved: 3 });

  inventory.reserve(db.products, items);
  assert.deepEqual(stockLevels(product), { stock: 5, reserved: 3 });
  const order = { id: 42, status: 'pending', paymentMode: 'cash', items };
  db.orders.push(order);

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(order.status, 'cancelled');
  const afterCancel = stockLevels(product);
  assert.deepEqual(afterCancel, { stock: 7, reserved: 3 });
  assert.deepEqual(orders.cancel(db, order.id), { ok: false, error: 'Order #42 is already cancelled' });
  assert.deepEqual(stockLevels(product), afterCancel);
});

test('selling all available units preserves wholesale reservations', () => {
  const product = tea(6, 3);
  const exact = [lineItem(product, 3)];
  assert.equal(inventory.check([product], exact).ok, true);
  assert.equal(inventory.check([product], [lineItem(product, 1), lineItem(product, 2)]).ok, true);
  assert.equal(inventory.check([product], [lineItem(product, 2), lineItem(product, 2)]).ok, false);

  inventory.reserve([product], exact);
  assert.deepEqual(stockLevels(product), { stock: 3, reserved: 3 });
  assert.equal(inventory.getSellableStock(product), 0);
  assert.equal(inventory.check([product], [lineItem(product, 1)]).ok, false);
});

test('cancelling a multi-product order restores each line exactly once', () => {
  const first = tea(7, 3);
  const second = { id: 22, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 60, stock: 6, reserved: 1 };
  const db = { products: [first, second], orders: [] };
  const items = [lineItem(first, 1), lineItem(second, 2), lineItem(first, 2)];
  const original = db.products.map(stockLevels);
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual(db.products.map(stockLevels), [{ stock: 4, reserved: 3 }, { stock: 4, reserved: 1 }]);
  db.orders.push({ id: 73, status: 'pending', paymentMode: 'cash', items });

  assert.equal(orders.cancel(db, 73).ok, true);
  assert.deepEqual(db.products.map(stockLevels), original);
  assert.equal(orders.cancel(db, 73).ok, false);
  assert.deepEqual(db.products.map(stockLevels), original);
});
