'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', stock, reserved };
}

function orderLine(qty) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', hsn: '1006', price: 10, qty };
}

test('FIXED BEHAVIOUR: inventory.check allows buying the last sellable unit', () => {
  const result = inventory.check([product(1, 0)], [orderLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 but accepts qty 0 when one is sellable', () => {
  const products = [product(1, 0)];
  assert.deepEqual(inventory.check(products, [orderLine(2)]), {
    ok: false,
    msg: 'Test product is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check(products, [orderLine(0)]), { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check allows the last unreserved unit', () => {
  const result = inventory.check([product(4, 3)], [orderLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CORRECT BEHAVIOUR: inventory.check rejects negative and nonnumeric quantities', () => {
  for (const qty of [-1, NaN, 'bad', null, true, '']) {
    const p = product(1, 0);
    const result = inventory.check([p], [orderLine(qty)]);
    assert.deepEqual(result, { ok: false, msg: 'Invalid quantity for Test product' });
    assert.equal(p.stock, 1);
  }
});

test('FIXED BEHAVIOUR: reserve then cancel restores stock once and leaves reserved unchanged', () => {
  const item = orderLine(2);
  const db = {
    products: [product(5, 2)],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: [item], total: 20 }]
  };

  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 3, reserved: 2 });

  const cancelled = orders.cancel(db, 1001, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });

  const repeated = orders.cancel(db, 1001, 'repeat cancellation');
  assert.equal(repeated.ok, false);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 5, reserved: 2 });
});

test('CORRECT BEHAVIOUR: allow exactly sellable stock and restore cancelled order stock once', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [orderLine(1)]), { ok: true });
  assert.deepEqual(inventory.check([product(1, 0)], [orderLine(2)]), {
    ok: false,
    msg: 'Test product is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check([product(4, 3)], [orderLine(1)]), { ok: true });

  const db = {
    products: [product(5, 2)],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: [orderLine(2)], total: 20 }]
  };
  const stockState = () => ({ stock: db.products[0].stock, reserved: db.products[0].reserved });

  assert.deepEqual(stockState(), { stock: 5, reserved: 2 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(stockState(), { stock: 3, reserved: 2 });

  const cancelled = orders.cancel(db, 1001, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepEqual(stockState(), { stock: 5, reserved: 2 });

  const repeated = orders.cancel(db, 1001, 'repeat cancellation');
  assert.equal(repeated.ok, false);
  assert.deepEqual(stockState(), { stock: 5, reserved: 2 });
});
