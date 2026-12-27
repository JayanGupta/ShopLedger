const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 90, stock, reserved };
}

function orderLine(item, qty) {
  const { id, sku, name, hsn, price } = item;
  return { id, sku, name, hsn, price, qty };
}

function stockLevels({ stock, reserved }) {
  return { stock, reserved };
}

test('buying the last unit is allowed', () => {
  const item = product(1, 0);

  assert.equal(inventory.getSellableStock(item), 1);
  assert.deepEqual(inventory.check([item], [orderLine(item, 1)]), { ok: true });
});

test('buying two units when only one is sellable is rejected', () => {
  const item = product(1, 0);

  assert.deepEqual(inventory.check([item], [orderLine(item, 2)]), {
    ok: false, msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('checking zero units when one is sellable succeeds without changing stock', () => {
  const item = product(1, 0);

  assert.deepEqual(inventory.check([item], [orderLine(item, 0)]), { ok: true });
  assert.deepEqual(stockLevels(item), { stock: 1, reserved: 0 });
});

test('checkout allows the last sellable unit with wholesale reservations', () => {
  const item = product(4, 3);

  assert.equal(inventory.getSellableStock(item), 1);
  assert.deepEqual(inventory.check([item], [orderLine(item, 1)]), { ok: true });
  assert.deepEqual(inventory.check([item], [orderLine(item, 2)]), {
    ok: false, msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('cancelling a pending order restores physical stock', () => {
  const item = product(4, 2);
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [orderLine(item, 1)] };
  const db = { products: [item], orders: [order] };
  const before = stockLevels(item);

  inventory.reserve(db.products, order.items);
  const afterReserve = stockLevels(item);
  const result = orders.cancel(db, order.id, 'Test cancellation');
  const afterCancel = stockLevels(item);

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual({ before, afterReserve, afterCancel }, {
    before: { stock: 4, reserved: 2 },
    afterReserve: { stock: 3, reserved: 2 },
    afterCancel: { stock: 4, reserved: 2 }
  });
});

test('checkout can use all sellable units while keeping wholesale reservations', () => {
  const item = product(4, 3);
  const items = [orderLine(item, 1)];

  assert.deepEqual(inventory.check([item], items), { ok: true });
  inventory.reserve([item], items);

  assert.deepEqual(stockLevels(item), { stock: 3, reserved: 3 });
  assert.equal(inventory.getSellableStock(item), 0);
  assert.equal(inventory.check([item], items).ok, false);
});

test('checkout rejects duplicate lines that together exceed sellable stock', () => {
  const item = product(5, 2);

  assert.equal(inventory.check([item], [orderLine(item, 1), orderLine(item, 2)]).ok, true);
  assert.equal(inventory.check([item], [orderLine(item, 2), orderLine(item, 2)]).ok, false);
  assert.deepEqual(stockLevels(item), { stock: 5, reserved: 2 });
});

test('cancelling restores every order line to physical stock exactly once', () => {
  const item = product(5, 2);
  const order = {
    id: 1002,
    status: 'pending',
    paymentMode: 'cash',
    items: [orderLine(item, 1), orderLine(item, 2)]
  };
  const db = { products: [item], orders: [order] };

  inventory.reserve(db.products, order.items);
  assert.deepEqual(stockLevels(item), { stock: 2, reserved: 2 });
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(stockLevels(item), { stock: 5, reserved: 2 });

  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(stockLevels(item), { stock: 5, reserved: 2 });
});
