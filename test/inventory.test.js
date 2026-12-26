const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function loadDb() {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8');
  return JSON.parse(raw);
}

test('inventory.check allows selling exact remaining sellable quantity', () => {
  const db = loadDb();
  assert.deepEqual(inventory.check(db.products, [{ id: 6, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(db.products, [{ id: 11, qty: 1 }]), { ok: true });
  const over = inventory.check(db.products, [{ id: 6, qty: 2 }]);
  assert.equal(over.ok, false);
});

test('cancelling Order #1007 restores physical stock for all items', () => {
  const db = loadDb();
  const gheeBefore = db.products.find((p) => p.id === 6).stock;
  const oilBefore = db.products.find((p) => p.id === 4).stock;
  const gheeReservedBefore = db.products.find((p) => p.id === 6).reserved;
  const oilReservedBefore = db.products.find((p) => p.id === 4).reserved;

  const res = orders.cancel(db, 1007, 'Customer cancelled');
  assert.equal(res.ok, true);
  assert.equal(res.order.status, 'cancelled');
  assert.equal(db.products.find((p) => p.id === 6).stock, gheeBefore + 2);
  assert.equal(db.products.find((p) => p.id === 4).stock, oilBefore + 2);
  assert.equal(db.products.find((p) => p.id === 6).reserved, gheeReservedBefore);
  assert.equal(db.products.find((p) => p.id === 4).reserved, oilReservedBefore);
});
