const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
const product = reserved => ({ id: 1, name: 'Ghee', stock: reserved + 1, reserved });
const item = qty => ({ id: 1, sku: 'DRY-001', name: 'Ghee', hsn: '0405', price: 450, qty });
const counts = p => [p.stock, p.reserved];

test('CURRENT BEHAVIOUR: stock and reservation boundaries', () => {
  for (const reserved of [0, 3]) {
    const products = [product(reserved)];
    assert.equal(inventory.check(products, [item(1)]).ok, true);
    assert.equal(inventory.check(products, [item(2)]).ok, false);
    assert.equal(inventory.check(products, [item(0)]).ok, true);
  }
});
test('CURRENT BEHAVIOUR: order reserve and cancellation', () => {
  const p = product(3);
  const db = { products: [p], orders: [{ id: 1007, status: 'pending', items: [item(1)] }] };
  assert.deepEqual(counts(p), [4, 3]);
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(counts(p), [3, 3]);
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(counts(p), [4, 3]);
});
test('last sellable unit can be bought without overselling on duplicate lines', () => {
  const products = [product(3)];
  assert.equal(inventory.check(products, [item(1)]).ok, true);
  assert.equal(inventory.check(products, [item(1), item(1)]).ok, false);
});
test('cancellation restores stock and reverses Khata once', () => {
  const p = product(3);
  const customer = { id: 2, totalBilled: 450, totalSettled: 0 };
  const db = { products: [p], customers: [customer], orders: [
    { id: 1007, status: 'pending', paymentMode: 'khata', customerId: 2, total: 450, items: [item(1)] }
  ] };
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.deepEqual(counts(p), [4, 3]);
  assert.equal(customer.totalBilled, 0);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.deepEqual(counts(p), [4, 3]);
  assert.equal(customer.totalBilled, 0);
});

test('invalid quantities cannot mask excess demand on a second line', () => {
  for (const qty of [-1, 'invalid', 0.5]) {
    assert.equal(inventory.check([product(3)], [item(qty), item(2)]).ok, false);
    assert.equal(inventory.check([product(3)], [item(qty)]).ok, false);
  }
});

test('cancelling two lines restores both products and preserves reservations', () => {
  const products = [product(3), { id: 2, stock: 6, reserved: 2 }];
  const before = structuredClone(products);
  const items = [item(1), { id: 2, sku: 'OIL-001', name: 'Oil', price: 190, hsn: '1512', qty: 2 }];
  const db = { products, orders: [{ id: 7, status: 'pending', items }] };
  inventory.reserve(products, items);
  assert.deepEqual(products.map(counts), [[3, 3], [4, 2]]);
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.deepEqual(products, before);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.deepEqual(products, before);
});
