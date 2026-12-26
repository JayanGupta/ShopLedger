const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006',
    price: 100, stock, reserved };
}

function orderItem(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function stockSnapshot(p) {
  return { stock: p.stock, reserved: p.reserved };
}

for (const [stock, reserved] of [[1, 0], [4, 3]]) {
  for (const qty of [1, 2, 0]) {
    test(`CURRENT BEHAVIOUR: check stock ${stock} reserved ${reserved} qty ${qty}`, () => {
      const p = product(stock, reserved);
      assert.equal(inventory.getSellableStock(p), 1);
      const result = inventory.check([p], [orderItem(p, qty)]);
      assert.deepEqual(result, qty <= 1
        ? { ok: true }
        : { ok: false, msg: 'Rice is out of stock (1 sellable available)' });
      assert.deepEqual(stockSnapshot(p), { stock, reserved });
    });
  }
}

test('CURRENT BEHAVIOUR: cancel restores physical stock without changing reservations', () => {
  const p = product(4, 3);
  const items = [orderItem(p, 1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending',
    paymentMode: 'cash', items }] };
  const before = stockSnapshot(p);
  inventory.reserve(db.products, items);
  const afterReserve = stockSnapshot(p);
  const result = orders.cancel(db, 10, 'Test cancellation');
  const afterCancel = stockSnapshot(p);

  assert.equal(result.ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([before, afterReserve, afterCancel], [
    { stock: 4, reserved: 3 },
    { stock: 3, reserved: 3 },
    { stock: 4, reserved: 3 }
  ]);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(stockSnapshot(p), afterCancel);
});

test('Selling exactly the remaining sellable stock is allowed', () => {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.check([p], [orderItem(p, 1)]).ok, true);
    assert.equal(inventory.check([p], [orderItem(p, 2)]).ok, false);
  }
});

test('Duplicate product lines cannot exceed sellable stock together', () => {
  const p = product(4, 1);
  assert.equal(inventory.check([p], [orderItem(p, 2), orderItem(p, 2)]).ok, false);
});

test('Cancellation restores physical stock exactly once without changing reservations', () => {
  const p = product(4, 3);
  const items = [orderItem(p, 1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending',
    paymentMode: 'cash', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual(stockSnapshot(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual(stockSnapshot(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual(stockSnapshot(p), { stock: 4, reserved: 3 });
});
