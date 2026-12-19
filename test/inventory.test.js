const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('order quantities accept positive whole units and numeric strings', () => {
  assert.equal(inventory.parseOrderQuantity(1), 1);
  assert.equal(inventory.parseOrderQuantity(' 02 '), 2);
});

test('invalid order quantities cannot become a one-unit sale', () => {
  for (const value of [0, '0', -1, 1.5, '2bad', '', null, undefined, true, [1], Infinity, 1e20]) {
    assert.equal(inventory.parseOrderQuantity(value), null);
  }
});

function rice(stock, reserved) {
  return { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 120, stock, reserved };
}

function orderLine(product, qty) {
  const { id, sku, name, hsn, price } = product;
  return { id, sku, name, hsn, price, qty };
}

function counts({ stock, reserved }) {
  return { stock, reserved };
}

function pendingOrder() {
  const product = rice(4, 1);
  const order = { id: 1001, status: 'pending', paymentMode: 'cash', items: [orderLine(product, 2)] };
  const db = { products: [product], orders: [order] };
  return { db, product, order };
}

test('CURRENT BEHAVIOUR: stock check allows buying the last sellable unit', () => {
  const product = rice(1, 0);
  assert.deepEqual(inventory.check([product], [orderLine(product, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock check rejects two units when one is sellable', () => {
  const product = rice(1, 0);
  assert.deepEqual(inventory.check([product], [orderLine(product, 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: stock check accepts zero units when one is sellable', () => {
  const product = rice(1, 0);
  assert.deepEqual(inventory.check([product], [orderLine(product, 0)]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock check excludes holds and allows the remaining unit', () => {
  const product = rice(4, 3);
  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [orderLine(product, 1)]), { ok: true });
  assert.deepEqual(inventory.check([product], [orderLine(product, 2)]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores its stock', () => {
  const { db, product, order } = pendingOrder();
  assert.deepEqual(counts(product), { stock: 4, reserved: 1 });

  inventory.reserve(db.products, order.items);
  assert.deepEqual(counts(product), { stock: 2, reserved: 1 });

  assert.deepEqual(orders.cancel(db, order.id), { ok: true, order });
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(counts(product), { stock: 4, reserved: 1 });
});

test('checkout can reserve exactly the remaining sellable quantity', () => {
  const product = rice(4, 3);
  const items = [orderLine(product, 1)];
  assert.deepEqual(inventory.check([product], items), { ok: true });
  inventory.reserve([product], items);
  assert.deepEqual(counts(product), { stock: 3, reserved: 3 });
  assert.equal(inventory.check([product], items).ok, false);
});

test('stock check totals repeated lines for the same product', () => {
  const product = rice(4, 1);
  const two = orderLine(product, 2);
  const anotherTwo = { ...two, id: String(product.id) };
  assert.deepEqual(inventory.check([product], [two, anotherTwo]), {
    ok: false,
    msg: 'Rice is out of stock (3 sellable available)'
  });
  assert.deepEqual(inventory.check([product], [two, orderLine(product, 1)]), { ok: true });
  assert.deepEqual(counts(product), { stock: 4, reserved: 1 });
});

test('cancellation restores ordered units exactly once and preserves wholesale holds', () => {
  const { db, product, order } = pendingOrder();
  inventory.reserve(db.products, order.items);
  assert.equal(orders.cancel(db, order.id).ok, true);
  const afterFirstCancel = counts(product);

  assert.deepEqual(orders.cancel(db, order.id), {
    ok: false,
    error: 'Order #1001 is already cancelled'
  });
  assert.deepEqual(counts(product), afterFirstCancel);
  assert.deepEqual(afterFirstCancel, { stock: 4, reserved: 1 });
});
