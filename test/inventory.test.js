const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product() {
  return { id: 11, sku: 'SPC-001', name: 'Byadgi Kashmiri Chilli Powder 500g', stock: 4, reserved: 3 };
}

test('inventory check allows the last sellable unit and rejects quantities above it', () => {
  const item = { id: 11, qty: 1 };
  assert.equal(inventory.getSellableStock(product()), 1);
  assert.equal(inventory.check([product()], [item]).ok, true);
  assert.equal(inventory.check([product()], [{ id: 11, qty: 2 }]).ok, false);
});

test('reserve followed by cancelling a pending order restores stock exactly once', () => {
  const p = product();
  const item = {
    id: p.id,
    sku: p.sku,
    name: p.name,
    hsn: '0904',
    price: 220,
    qty: 1
  };
  const db = {
    products: [p],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'cash', items: [item], total: 242 }],
    customers: []
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: before.stock - 1, reserved: before.reserved });

  assert.equal(orders.cancel(db, 1007, 'test cancellation').ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, before);
  assert.equal(db.orders[0].status, 'cancelled');

  assert.equal(orders.cancel(db, 1007, 'duplicate cancellation').ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, before);
});
