const { test } = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function makeProduct(stock, reserved) {
  return { id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function makeLine({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function stockSnapshot({ stock, reserved }) {
  return { stock, reserved };
}

test('CURRENT BEHAVIOUR: accepts one unit when only one is sellable', () => {
  const product = makeProduct(1, 0);
  assert.deepEqual(inventory.check([product], [makeLine(product, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: rejects two units when only one is sellable', () => {
  const product = makeProduct(1, 0);
  assert.deepEqual(inventory.check([product], [makeLine(product, 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: accepts zero units when one is sellable', () => {
  const product = makeProduct(1, 0);
  assert.deepEqual(inventory.check([product], [makeLine(product, 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: four in stock with three reserved leaves one sellable and allows a sale of one', () => {
  const product = makeProduct(4, 3);
  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [makeLine(product, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserving deducts stock and cancelling a pending order restores it', () => {
  const product = makeProduct(5, 3);
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [makeLine(product, 1)] };
  const db = { products: [product], orders: [order] };

  const beforeOrder = stockSnapshot(product);
  inventory.reserve(db.products, order.items);
  const afterReserve = stockSnapshot(product);

  const result = orders.cancel(db, order.id, 'Cancelled at counter');
  const afterCancel = stockSnapshot(product);

  assert.equal(result.ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual({ beforeOrder, afterReserve, afterCancel }, {
    beforeOrder: { stock: 5, reserved: 3 },
    afterReserve: { stock: 4, reserved: 3 },
    afterCancel: { stock: 5, reserved: 3 }
  });
});

test('allows the exact sellable quantity while protecting reserved units', () => {
  const product = makeProduct(5, 2);
  assert.deepEqual(inventory.check([product], [makeLine(product, 3)]), { ok: true });
  assert.equal(inventory.check([product], [makeLine(product, 4)]).ok, false);
});

test('rejects repeated product lines that exceed sellable stock together', () => {
  const product = makeProduct(5, 2);
  const items = [makeLine(product, 2), makeLine(product, 2)];
  assert.deepEqual(inventory.check([product], items), {
    ok: false,
    msg: 'Rice is out of stock (3 sellable available)'
  });
});

test('returns stock exactly once when cancelling a pending order', () => {
  const product = makeProduct(5, 3);
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [makeLine(product, 2)] };
  const db = { products: [product], orders: [order] };
  inventory.reserve(db.products, order.items);

  const firstCancel = orders.cancel(db, order.id);
  const afterFirstCancel = stockSnapshot(product);
  const secondCancel = orders.cancel(db, order.id);
  const afterSecondCancel = stockSnapshot(product);

  assert.equal(firstCancel.ok, true);
  assert.deepEqual(secondCancel, { ok: false, error: 'Order #1001 is already cancelled' });
  assert.deepEqual({ afterFirstCancel, afterSecondCancel }, {
    afterFirstCancel: { stock: 5, reserved: 3 },
    afterSecondCancel: { stock: 5, reserved: 3 }
  });
});
