const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, name: 'Test Product', stock, reserved };
}

function lineItem() {
  return {
    id: 1,
    sku: 'TST-001',
    name: 'Test Product',
    hsn: '1006',
    price: 100,
    qty: 1
  };
}

test('CURRENT BEHAVIOUR: inventory.check accepts qty 1 when sellable stock is exactly 1', () => {
  assert.deepStrictEqual(inventory.check([product(1, 0)], [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  assert.equal(inventory.check([product(1, 0)], [{ id: 1, qty: 2 }]).ok, false);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  assert.deepStrictEqual(inventory.check([product(1, 0)], [{ id: 1, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 1 when stock 4 has reserved 3', () => {
  assert.equal(inventory.getSellableStock(product(4, 3)), 1);
  assert.equal(inventory.check([product(4, 3)], [{ id: 1, qty: 1 }]).ok, true);
});

test('CURRENT BEHAVIOUR: reserve lowers stock and cancel restores it for route-shaped line items', () => {
  const p = product(4, 3);
  const item = lineItem();
  const db = {
    nextOrderId: 1009,
    products: [p],
    orders: [],
    customers: []
  };
  const order = orders.add(db, {
    status: 'pending',
    items: [item],
    total: 100
  });

  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
  inventory.reserve(db.products, [item]);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });

  const cancelled = orders.cancel(db, order.id, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});

test('CURRENT BEHAVIOUR: cancelling the same order twice restores stock only once', () => {
  const p = product(4, 3);
  const item = lineItem();
  const db = { nextOrderId: 1009, products: [p], orders: [], customers: [] };
  const order = orders.add(db, { status: 'pending', items: [item], total: 100 });
  inventory.reserve(db.products, [item]);

  orders.cancel(db, order.id, 'first cancellation');
  const second = orders.cancel(db, order.id, 'second cancellation');
  assert.equal(second.ok, false);
  assert.equal(second.error, 'Order #' + order.id + ' is already cancelled');
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});

test('inventory allows exactly sellable stock and cancellation restores stock once', () => {
  const p = product(4, 3);
  const item = lineItem();
  const db = { nextOrderId: 1009, products: [p], orders: [], customers: [] };

  assert.equal(inventory.check([p], [{ id: 1, qty: 1 }]).ok, true);
  inventory.reserve(db.products, [item]);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });

  const order = orders.add(db, { status: 'pending', items: [item], total: 100 });
  const cancelled = orders.cancel(db, order.id, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });

  const second = orders.cancel(db, order.id, 'duplicate cancellation');
  assert.equal(second.ok, false);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});
