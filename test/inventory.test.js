const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product() {
  return { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 640, stock: 4, reserved: 3 };
}

function line(qty) {
  const p = product();
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('CURRENT BEHAVIOUR: last sellable unit is accepted', () => {
  const p = product();
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(1)]).ok, true);
});

test('CURRENT BEHAVIOUR: quantity above sellable stock is rejected', () => {
  assert.equal(inventory.check([product()], [line(2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero quantity is rejected', () => {
  assert.equal(inventory.check([product()], [line(0)]).ok, false);
});

test('CURRENT BEHAVIOUR: cancel restores deducted stock once', () => {
  const p = { ...product(), stock: 10 };
  const items = [line(2)];
  const db = { products: [p], orders: [{ id: 7, status: 'pending', items }] };
  const snapshot = () => [p.stock, p.reserved];
  assert.deepEqual(snapshot(), [10, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual(snapshot(), [8, 3]);
  assert.equal(orders.cancel(db, 7, 'Test').ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(snapshot(), [10, 3]);
  assert.equal(orders.cancel(db, 7, 'Again').ok, false);
  assert.deepEqual(snapshot(), [10, 3]);
});
test('Sellable boundaries and cancellation restore stock exactly once', () => {
  const p = product();
  assert.equal(inventory.check([p], [line(1)]).ok, true);
  assert.equal(inventory.check([p], [line(2)]).ok, false);
  assert.equal(inventory.check([p], [line(0)]).ok, false);
  assert.equal(inventory.check([p], [line(1), line(1)]).ok, false);
  const items = [line(1)];
  const db = { products: [p], orders: [{ id: 7, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});

test('CURRENT BEHAVIOUR: invalid quantities cannot change stock', () => {
  for (const qty of [0, -1, 1.5, NaN, Infinity, 'abc', '', null, true, undefined]) {
    const p = product();
    assert.equal(inventory.check([p], [line(qty)]).ok, false, String(qty));
    assert.deepEqual([p.stock, p.reserved], [4, 3]);
  }
});

test('CURRENT BEHAVIOUR: duplicate lines share the sellable limit', () => {
  const p = { ...product(), stock: 5, reserved: 3 };
  assert.equal(inventory.check([p], [line(1), line(1)]).ok, true);
  assert.equal(inventory.check([p], [line(1), line(2)]).ok, false);
  assert.equal(inventory.check([p], [{ ...line(1), id: 999 }]).ok, false);
});

test('CURRENT BEHAVIOUR: no sellable stock rejects positive quantities', () => {
  for (const reserved of [4, 5]) {
    const p = { ...product(), reserved };
    assert.equal(inventory.check([p], [line(1)]).ok, false);
  }
});

test('CURRENT BEHAVIOUR: cancellation restores each product and preserves reservations', () => {
  const p = { ...product(), stock: 8, reserved: 2 };
  const q = { ...product(), id: 2, stock: 5, reserved: 1 };
  const items = [line(1), line(2), { ...line(1), id: 2 }];
  const db = { products: [p, q], orders: [{ id: 7, status: 'pending', items }] };
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved, q.stock, q.reserved], [5, 2, 4, 1]);
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.deepEqual([p.stock, p.reserved, q.stock, q.reserved], [8, 2, 5, 1]);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.deepEqual([p.stock, p.reserved, q.stock, q.reserved], [8, 2, 5, 1]);
});

test('Cancellation leaves the order and stock unchanged if restoration fails', () => {
  for (const bad of [{ ...line(1), id: 999 }, line(0), null]) {
    const p = product();
    const db = { products: [p], orders: [{ id: 7, status: 'pending', items: [line(1), bad] }] };
    assert.equal(orders.cancel(db, 7).ok, false);
    assert.deepEqual([p.stock, p.reserved], [4, 3]);
    assert.equal(db.orders[0].status, 'pending');
  }
});

test('Cancellation reverses a Khata debit once alongside stock', () => {
  const p = { ...product(), stock: 10, reserved: 2 };
  const items = [line(2)];
  const customer = { id: 1, openingBalance: 0, totalBilled: 500, totalSettled: 100 };
  const db = { products: [p], customers: [customer], orders: [
    { id: 7, status: 'pending', paymentMode: 'khata', customerId: 1, total: 200, items }
  ] };
  inventory.reserve(db.products, items);
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.deepEqual([p.stock, p.reserved, customer.totalBilled, customer.balance], [10, 2, 300, 200]);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.deepEqual([p.stock, customer.totalBilled], [10, 300]);
});

test('Missing line items are rejected by the stock check', () => {
  assert.equal(inventory.check([product()], [null]).ok, false);
});
