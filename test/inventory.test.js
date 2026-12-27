const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product() {
  return { id: 7, sku: 'G-7', name: 'Ghee', hsn: '0405', price: 450, stock: 4, reserved: 3 };
}

function line(qty) {
  return { id: 7, sku: 'G-7', name: 'Ghee', hsn: '0405', price: 450, qty };
}

test('CURRENT BEHAVIOUR: last sellable unit is accepted', () => {
  const p = product();
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [line(1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: quantity above sellable stock is rejected', () => {
  assert.equal(inventory.check([product()], [line(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero quantity passes the stock check', () => {
  assert.deepEqual(inventory.check([product()], [line(0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock', () => {
  const p = product();
  const items = [line(1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items }] };
  const snapshot = () => [p.stock, p.reserved];
  assert.deepEqual(snapshot(), [4, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual(snapshot(), [3, 3]);
  assert.equal(orders.cancel(db, 10, 'Test').ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(snapshot(), [4, 3]);
  assert.equal(orders.cancel(db, 10, 'Again').ok, false);
  assert.deepEqual(snapshot(), [4, 3]);
});

test('Stock check allows exactly the sellable quantity but not more', () => {
  assert.deepEqual(inventory.check([product()], [line(1)]), { ok: true });
  assert.equal(inventory.check([product()], [line(2)]).ok, false);
  assert.equal(inventory.check([product()], [line(1), line(1)]).ok, false);
});

test('Cancellation restores physical stock exactly once without changing holds', () => {
  const p = product();
  const items = [line(1)];
  const db = { products: [p], orders: [{ id: 10, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 10).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 10).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});
