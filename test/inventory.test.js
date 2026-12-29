const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function productDb(stock, reserved) {
  return {
    nextOrderId: 1001,
    products: [{ id: 7, sku: 'EDGE-7', name: 'Sample', hsn: '1006', price: 10, stock, reserved }],
    orders: [],
    customers: [],
    settlements: [],
    auditLog: []
  };
}

test('characterization: inventory.check allows quantity below sellable stock', () => {
  const products = [{ id: 7, name: 'Sample', stock: 2, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
});

test('characterization: inventory.reserve deducts committed quantities from stock', () => {
  const db = productDb(5, 1);
  const items = [{ id: 7, qty: 2 }];

  inventory.reserve(db.products, items);
  assert.equal(db.products[0].stock, 3);
  assert.equal(db.products[0].reserved, 1);
});

test('characterization: cancellation marks a pending order and rejects repeat cancellation', () => {
  const db = productDb(5, 1);
  const items = [{ id: 7, sku: 'EDGE-7', name: 'Sample', hsn: '1006', price: 10, qty: 2 }];
  inventory.reserve(db.products, items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const order = orders.add(db, { status: 'pending', paymentMode: 'cash', items, total: 20 });

  assert.equal(afterReserve.stock, 3);
  assert.equal(afterReserve.reserved, 1);
  assert.equal(orders.cancel(db, order.id, 'test').ok, true);
  assert.equal(order.status, 'cancelled');
  assert.equal(order.cancelReason, 'test');
  assert.deepEqual(orders.cancel(db, order.id, 'again'), {
    ok: false,
    error: 'Order #1001 is already cancelled'
  });
});

test('regression: inventory.check accepts exactly all remaining sellable stock', () => {
  const products = [{ id: 7, name: 'Sample', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 7, qty: 1 }]), { ok: true });
});

test('regression: inventory.check rejects duplicate lines whose combined quantity exceeds stock', () => {
  const products = [{ id: 7, name: 'Sample', stock: 3, reserved: 0 }];
  assert.equal(inventory.check(products, [{ id: 7, qty: 2 }, { id: 7, qty: 2 }]).ok, false);
});

test('regression: cancelling a pending order restores physical stock exactly once', () => {
  const db = productDb(5, 1);
  const items = [{ id: 7, sku: 'EDGE-7', name: 'Sample', hsn: '1006', price: 10, qty: 2 }];
  const stockBeforeOrder = db.products[0].stock;
  inventory.reserve(db.products, items);
  const order = orders.add(db, { status: 'pending', paymentMode: 'cash', items, total: 20 });

  assert.equal(db.products[0].stock, 3);
  assert.equal(orders.cancel(db, order.id, 'test').ok, true);
  assert.equal(db.products[0].stock, stockBeforeOrder);
  assert.equal(db.products[0].reserved, 1);
  assert.equal(orders.cancel(db, order.id, 'again').ok, false);
  assert.equal(db.products[0].stock, stockBeforeOrder);
});
