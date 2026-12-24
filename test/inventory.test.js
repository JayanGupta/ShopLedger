const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock = 4, reserved = 3) {
  return { id: 1, sku: 'R-1', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function stockState(p) {
  return { stock: p.stock, reserved: p.reserved };
}

test('CURRENT BEHAVIOUR: check with one sellable unit', () => {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.getSellableStock(p), 1);
    assert.deepEqual(inventory.check([p], [line(p, 1)]), { ok: true });
    assert.deepEqual(inventory.check([p], [line(p, 2)]), {
      ok: false, msg: 'Rice is out of stock (1 sellable available)'
    });
    assert.deepEqual(inventory.check([p], [line(p, 0)]), { ok: true });
  }
});

test('CURRENT BEHAVIOUR: cancel restores physical stock once', () => {
  const p = product();
  const items = [line(p, 1)];
  const db = {
    products: [p],
    orders: [{ id: 10, status: 'pending', paymentMode: 'cash', items }]
  };
  assert.deepEqual(stockState(p), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, items);
  assert.deepEqual(stockState(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 10, 'Test').ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(stockState(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10, 'Again').ok, false);
  assert.deepEqual(stockState(p), { stock: 4, reserved: 3 });
});

test('Stock checks allow exactly the sellable quantity and reject excess', () => {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
    assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
    assert.equal(inventory.check([p], [line(p, 1), line(p, 1)]).ok, false);
  }
});

test('Cancellation restores physical stock exactly once', () => {
  const p = product();
  const items = [line(p, 1)];
  const db = {
    products: [p],
    orders: [{ id: 10, status: 'pending', paymentMode: 'cash', items }]
  };
  inventory.reserve(db.products, items);
  assert.deepEqual(stockState(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(stockState(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(stockState(p), { stock: 4, reserved: 3 });
});
