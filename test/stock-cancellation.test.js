const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

const seed = JSON.parse(fs.readFileSync(
  path.join(__dirname, 'fixtures', 'ticket-2-seed.json'), 'utf8'
));
const freshSeed = () => structuredClone(seed);
const product = (db, id) => db.products.find(p => p.id === id);

for (const sku of ['DRY-001', 'SPC-001']) {
  test('The last sellable unit of ' + sku + ' can be sold', () => {
    const db = freshSeed();
    const p = db.products.find(item => item.sku === sku);
    assert.equal(inventory.getSellableStock(p), 1);
    const reserved = p.reserved;
    assert.equal(inventory.check(db.products, [{ id: p.id, qty: 1 }]).ok, true);
    inventory.reserve(db.products, [{ id: p.id, qty: 1 }]);
    assert.equal(p.stock, reserved);
    assert.equal(p.reserved, reserved);
  });

  test('More than the sellable stock of ' + sku + ' is rejected', () => {
    const db = freshSeed();
    const p = db.products.find(item => item.sku === sku);
    assert.equal(inventory.check(db.products, [{ id: p.id, qty: 2 }]).ok, false);
  });
}

test('Repeated product lines cannot exceed combined sellable stock', () => {
  const db = freshSeed();
  const p = db.products.find(item => item.sku === 'SPC-001');
  assert.equal(inventory.check(db.products, [
    { id: p.id, qty: 1 }, { id: p.id, qty: 1 }
  ]).ok, false);
});

test('Cancelling pending order #1007 restores physical stock and reverses Khata once', () => {
  const db = freshSeed();
  const order = orders.get(db, 1007);
  const before = order.items.map(item => ({
    id: item.id, stock: product(db, item.id).stock,
    reserved: product(db, item.id).reserved, qty: item.qty
  }));
  const customer = db.customers.find(c => c.id === order.customerId);
  const billed = customer.totalBilled;
  const balance = customer.balance;
  assert.equal(orders.cancel(db, order.id, 'test').ok, true);
  assert.equal(order.status, 'cancelled');
  for (const item of before) {
    assert.equal(product(db, item.id).stock, item.stock + item.qty);
    assert.equal(product(db, item.id).reserved, item.reserved);
  }
  assert.equal(customer.totalBilled, Math.round((billed - order.total) * 100) / 100);
  assert.equal(customer.balance, Math.round((balance - order.total) * 100) / 100);
  const after = structuredClone(db);
  assert.equal(orders.cancel(db, order.id, 'again').ok, false);
  assert.deepEqual(db, after);
});

test('Cancelling a newly reserved cash order restores stock without changing reservations or Khata', () => {
  const db = freshSeed();
  const p = product(db, 1);
  const stock = p.stock;
  const reserved = p.reserved;
  const customers = structuredClone(db.customers);
  const items = [{ id: p.id, qty: 2 }];
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.equal(p.stock, stock - 2);
  const order = orders.add(db, { items, paymentMode: 'cash', total: 0 });
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(p.stock, stock);
  assert.equal(p.reserved, reserved);
  assert.deepEqual(db.customers, customers);
});
