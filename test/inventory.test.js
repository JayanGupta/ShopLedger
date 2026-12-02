const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('exact sellable stock can be bought, excess is rejected, and cancellation restores stock once', () => {
  const product = {
    id: 7, sku: 'TEST-007', name: 'Stock item', hsn: '1006',
    price: 100, stock: 4, reserved: 1
  };
  const line = {
    id: product.id, sku: product.sku, name: product.name,
    hsn: product.hsn, price: product.price, qty: 3
  };
  const db = {
    products: [product],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash',
      items: [line], total: 315 }]
  };

  assert.equal(inventory.getSellableStock(product), 3);
  assert.deepEqual(inventory.check(db.products, [line]), { ok: true });
  assert.equal(inventory.check(db.products, [{ id: 7, qty: 4 }]).ok, false);
  assert.equal(inventory.check(db.products, [
    { id: 7, qty: 2 }, { id: 7, qty: 2 }
  ]).ok, false);

  inventory.reserve(db.products, [line]);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved },
    { stock: 1, reserved: 1 });
  assert.equal(orders.cancel(db, 1001, 'Customer cancelled').ok, true);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved },
    { stock: 4, reserved: 1 });
  assert.equal(orders.cancel(db, 1001, 'Repeat').ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved },
    { stock: 4, reserved: 1 });
});

test('CURRENT BEHAVIOUR: one sellable unit can be ordered, but two cannot', () => {
  const product = { id: 1, name: 'Last unit', stock: 1, reserved: 0 };

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Last unit is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: zero quantity passes the inventory check', () => {
  const product = { id: 1, name: 'Last unit', stock: 1, reserved: 0 };

  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserved stock leaves one sellable unit that can be sold', () => {
  const product = { id: 1, name: 'Reserved product', stock: 4, reserved: 3 };

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores deducted stock', () => {
  const product = {
    id: 7, sku: 'TEST-007', name: 'Stock item', hsn: '1006',
    price: 100, stock: 4, reserved: 1
  };
  // Match the snapshot assembled by POST /api/orders in routes/orders.js.
  const line = {
    id: product.id, sku: product.sku, name: product.name,
    hsn: product.hsn, price: product.price, qty: 2
  };
  const db = {
    products: [product],
    orders: [{
      id: 1001, date: '15/03/2022', customer: 'Walk-in',
      customerId: null, paymentMode: 'cash', status: 'pending',
      items: [line], coupon: '', subtotal: 200, discount: 0,
      tax: 10, total: 210
    }]
  };

  const before = { stock: product.stock, reserved: product.reserved };
  assert.deepEqual(inventory.check(db.products, [line]), { ok: true });
  inventory.reserve(db.products, [line]);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const result = orders.cancel(db, 1001, 'Customer cancelled');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(before, { stock: 4, reserved: 1 });
  assert.deepEqual(afterReserve, { stock: 2, reserved: 1 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 4, reserved: 1 });
});
