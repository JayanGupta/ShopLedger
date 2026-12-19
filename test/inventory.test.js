const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product() {
  return { id: 1, sku: 'TEST-1', name: 'Rice', hsn: '1006',
    price: 100, stock: 4, reserved: 3 };
}

function orderLine(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: qty };
}

test('CURRENT BEHAVIOUR: check accepts the last sellable unit', () => {
  const p = product();
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [orderLine(p, 1)]), { ok: true });
});
test('CURRENT BEHAVIOUR: check rejects more than the sellable quantity', () => {
  const p = product();
  assert.deepEqual(inventory.check([p], [orderLine(p, 2)]),
    { ok: false, msg: 'Rice is out of stock (1 sellable available)' });
});

test('CURRENT BEHAVIOUR: check accepts zero quantity with one sellable unit', () => {
  const p = product();
  assert.deepEqual(inventory.check([p], [orderLine(p, 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancel after reserve restores physical stock', () => {
  const p = { ...product(), stock: 8 };
  const items = [orderLine(p, 2)];
  const db = { products: [p], orders: [
    { id: 1001, status: 'pending', paymentMode: 'cash', items }
  ] };
  const states = [];
  const snapshot = () => ({ stock: p.stock, reserved: p.reserved });
  states.push(snapshot());
  assert.deepEqual(inventory.check(db.products, items), { ok: true });
  inventory.reserve(db.products, items);
  states.push(snapshot());
  const result = orders.cancel(db, 1001, 'test');
  states.push(snapshot());
  assert.equal(result.ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(states, [
    { stock: 8, reserved: 3 },
    { stock: 6, reserved: 3 },
    { stock: 8, reserved: 3 }
  ]);
  assert.equal(orders.cancel(db, 1001, 'again').ok, false);
  assert.deepEqual(snapshot(), { stock: 8, reserved: 3 });
});

test('Correct stock check allows exactly the sellable quantity', () => {
  const p = product();
  assert.deepEqual(inventory.check([p], [orderLine(p, 1)]), { ok: true });
  assert.equal(inventory.check([p], [orderLine(p, 2)]).ok, false);
});

test('Correct stock check combines duplicate product quantities', () => {
  const p = product();
  assert.equal(inventory.check([p], [orderLine(p, 1), orderLine(p, 1)]).ok, false);
});

test('Correct cancellation restores stock exactly once and preserves reservations', () => {
  const p = { ...product(), stock: 8 };
  const items = [orderLine(p, 2)];
  const db = { products: [p], orders: [
    { id: 1001, status: 'pending', paymentMode: 'cash', items }
  ] };
  inventory.reserve(db.products, items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 6, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 3 });
  assert.equal(orders.cancel(db, 1001).ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 3 });
});

test('Correct inventory.release restores physical stock using line item id', () => {
  const p = { ...product(), stock: 6 };
  inventory.release([p], [orderLine(p, 2)]);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 3 });
});