const assert = require('node:assert/strict');
const { test } = require('node:test');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function stockLevels({ stock, reserved }) {
  return { stock, reserved };
}

function pendingSale() {
  const product = {
    id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640,
    stock: 4, reserved: 3
  };
  const order = {
    id: 1009,
    status: 'pending',
    paymentMode: 'cash',
    items: [{
      id: product.id,
      sku: product.sku,
      name: product.name,
      hsn: product.hsn,
      price: product.price,
      qty: 1
    }]
  };
  return { db: { products: [product], orders: [] }, product, order };
}

const oneLeft = { id: 1, name: 'Rice', stock: 1, reserved: 0 };

test('CURRENT BEHAVIOUR: stock check allows buying the only sellable unit', () => {
  assert.deepEqual(inventory.check([oneLeft], [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock check rejects two units when only one is sellable', () => {
  assert.deepEqual(inventory.check([oneLeft], [{ id: 1, qty: 2 }]), {
    ok: false, msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: stock check accepts zero requested units when one is sellable', () => {
  assert.deepEqual(inventory.check([oneLeft], [{ id: 1, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: wholesale holds leave one sellable unit and checkout allows it', () => {
  const { db, product, order } = pendingSale();

  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check(db.products, order.items), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores its deducted stock', () => {
  const { db, product, order } = pendingSale();

  assert.deepEqual(stockLevels(product), { stock: 4, reserved: 3 });
  inventory.reserve(db.products, order.items);
  db.orders.push(order);
  assert.deepEqual(stockLevels(product), { stock: 3, reserved: 3 });

  const result = orders.cancel(db, order.id, 'Customer cancelled');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(stockLevels(product), { stock: 4, reserved: 3 });
});

test('checkout accepts the final sellable unit and rejects an extra unit', () => {
  const { db, order } = pendingSale();

  assert.equal(inventory.check(db.products, [{ ...order.items[0], qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check(db.products, order.items), { ok: true });
});

test('stock check counts repeated product lines against the same sellable stock', () => {
  const { db, product, order } = pendingSale();
  product.stock = 5;
  const line = order.items[0];

  assert.deepEqual(inventory.check(db.products, [line, { ...line }]), { ok: true });
  assert.equal(inventory.check(db.products, [line, { ...line }, { ...line }]).ok, false);
});

test('cancelling restores physical stock once and keeps wholesale reservations', () => {
  const { db, product, order } = pendingSale();
  inventory.reserve(db.products, order.items);
  db.orders.push(order);

  const cancellation = orders.cancel(db, order.id, 'Customer cancelled');
  assert.equal(cancellation.ok, true);
  assert.deepEqual(stockLevels(product), { stock: 4, reserved: 3 });
  assert.equal(inventory.getSellableStock(product), 1);

  const repeated = orders.cancel(db, order.id, 'Retried cancellation');
  assert.deepEqual(repeated, { ok: false, error: 'Order #1009 is already cancelled' });
  assert.deepEqual(stockLevels(product), { stock: 4, reserved: 3 });
});
