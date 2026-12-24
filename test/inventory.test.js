const { test } = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return { id: 7, sku: 'RICE', name: 'Rice', hsn: '1006', price: 50, stock, reserved };
}

function lineItem({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function stockLevels({ stock, reserved }) {
  return { stock, reserved };
}

test('check accepts qty 1 when one unit is sellable', () => {
  const rice = product(1);
  assert.deepEqual(inventory.check([rice], [lineItem(rice, 1)]), { ok: true });
});

test('check rejects qty 2 when one unit is sellable', () => {
  const rice = product(1);
  assert.deepEqual(inventory.check([rice], [lineItem(rice, 2)]), {
    ok: false, msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('check accepts qty 0 when one unit is sellable', () => {
  const rice = product(1);
  assert.deepEqual(inventory.check([rice], [lineItem(rice, 0)]), { ok: true });
});

test('check accepts the one sellable unit when stock is 4 and reserved is 3', () => {
  const rice = product(4, 3);
  assert.equal(inventory.getSellableStock(rice), 1);
  assert.deepEqual(inventory.check([rice], [lineItem(rice, 1)]), { ok: true });
  assert.equal(inventory.check([rice], [lineItem(rice, 2)]).ok, false);
});

test('check rejects duplicate lines that exceed the sellable quantity', () => {
  const rice = product(3);
  assert.equal(inventory.check([rice], [lineItem(rice, 2), lineItem(rice, 2)]).ok, false);
});

test('cancelling a pending order restores physical stock and preserves reserved units', () => {
  const rice = product(8, 3);
  const items = [lineItem(rice, 2)];
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items };
  const db = { products: [rice], orders: [] };

  const before = stockLevels(rice);
  inventory.reserve(db.products, items);
  db.orders.push(order);
  const afterReserve = stockLevels(rice);

  const result = orders.cancel(db, order.id, 'Test cancellation');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Test cancellation');
  assert.deepEqual([before, afterReserve, stockLevels(rice)], [
    { stock: 8, reserved: 3 }, { stock: 6, reserved: 3 }, { stock: 8, reserved: 3 }
  ]);
});

test('checks the combined quantity when the same product ID appears as a number and a string', () => {
  const rice = product(3);
  const numericLine = lineItem(rice, 2);
  const stringId = { ...rice, id: String(rice.id) };

  assert.equal(inventory.check([rice], [numericLine, lineItem(stringId, 1)]).ok, true);
  assert.equal(inventory.check([rice], [numericLine, lineItem(stringId, 2)]).ok, false);
});

test('cancelling twice restores each product only on the first call', () => {
  const rice = product(8, 3);
  const tea = { ...product(5, 1), id: 8, sku: 'TEA', name: 'Tea', hsn: '0902' };
  const items = [lineItem(rice, 2), lineItem(tea, 1)];
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items };
  const db = { products: [rice, tea], orders: [order] };

  inventory.reserve(db.products, items);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(db.products.map(stockLevels), [{ stock: 8, reserved: 3 }, { stock: 5, reserved: 1 }]);

  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(db.products.map(stockLevels), [{ stock: 8, reserved: 3 }, { stock: 5, reserved: 1 }]);
});
