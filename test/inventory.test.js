const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

// Match the line shape constructed by routes/orders.js.
function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

function counts(p) {
  return { stock: p.stock, reserved: p.reserved };
}

test('CURRENT BEHAVIOUR: check accepts the last sellable unit but rejects excess and zero', () => {
  for (const p of [product(1, 0), product(4, 3)]) {
    assert.equal(inventory.getSellableStock(p), 1);
    assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
    assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
    assert.equal(inventory.check([p], [line(p, 0)]).ok, false);
  }
});

test('CURRENT BEHAVIOUR: check combines duplicate product lines', () => {
  const p = product(3, 0);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores physical stock once', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 1, status: 'pending', paymentMode: 'cash', items }] };
  const before = counts(p);
  inventory.reserve(db.products, items);
  const afterReserve = counts(p);
  const result = orders.cancel(db, 1, 'Test');
  const afterCancel = counts(p);
  assert.equal(result.ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.deepEqual(counts(p), afterCancel);
});

test('Check allows exactly the sellable quantity but rejects excess and zero', () => {
  const p = product(4, 3);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, false);
});

test('Check rejects duplicate lines whose combined quantity exceeds stock', () => {
  const p = product(3, 0);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
});

test('Cancellation restores physical stock once without changing reservations', () => {
  const p = product(4, 3);
  const items = [line(p, 1)];
  const db = { products: [p], orders: [{ id: 1, status: 'pending', paymentMode: 'cash', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(p), { stock: 3, reserved: 3 });
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.deepEqual(counts(p), { stock: 4, reserved: 3 });
});
