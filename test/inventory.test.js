const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

const lastUnit = { id: 1, name: 'Notebook', stock: 1, reserved: 0 };
const oneSellableError = {
  ok: false,
  msg: 'Notebook is out of stock (1 sellable available)'
};

test('check accepts qty 1 with 1 sellable', () => {
  assert.deepEqual(inventory.check([lastUnit], [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: check rejects qty 2 with 1 sellable', () => {
  assert.deepEqual(inventory.check([lastUnit], [{ id: 1, qty: 2 }]), oneSellableError);
});

test('CURRENT BEHAVIOUR: check accepts qty 0 with 1 sellable', () => {
  assert.deepEqual(inventory.check([lastUnit], [{ id: 1, qty: 0 }]), { ok: true });
});

test('check accepts qty 1 with stock 4 and reserved 3', () => {
  const product = { ...lastUnit, stock: 4, reserved: 3 };
  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 1 }]), { ok: true });
});

test('cancelling a pending order restores stock and preserves reserved stock', () => {
  const product = {
    id: 1,
    sku: 'NOTE-1',
    name: 'Notebook',
    hsn: '4820',
    price: 50,
    stock: 6,
    reserved: 3
  };
  const items = [{
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 2
  }];
  const db = { products: [product], orders: [] };
  const stockState = () => ({ stock: product.stock, reserved: product.reserved });

  assert.deepEqual(stockState(), { stock: 6, reserved: 3 });

  inventory.reserve(db.products, items);
  const order = { id: 1, status: 'pending', paymentMode: 'cash', items };
  db.orders.push(order);
  assert.deepEqual(stockState(), { stock: 4, reserved: 3 });

  const result = orders.cancel(db, order.id, 'Test cancellation');
  assert.equal(result.ok, true);
  assert.equal(order.status, 'cancelled');
  assert.deepEqual(stockState(), { stock: 6, reserved: 3 });
});

test('checkout accepts all sellable units and rejects a quantity above that limit', () => {
  const product = { ...lastUnit, stock: 5, reserved: 2 };

  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 3 }]), { ok: true });
  assert.deepEqual(inventory.check([product], [{ id: 1, qty: 4 }]), {
    ok: false,
    msg: 'Notebook is out of stock (3 sellable available)'
  });
});

test('cancellation restores every order line exactly once', () => {
  const products = [
    { id: 1, sku: 'NOTE-1', name: 'Notebook', hsn: '4820', price: 50, stock: 7, reserved: 2 },
    { id: 2, sku: 'NOTE-2', name: 'Notepad', hsn: '4820', price: 25, stock: 5, reserved: 1 }
  ];
  const items = products.map(({ id, sku, name, hsn, price }, index) => ({
    id, sku, name, hsn, price, qty: index + 2
  }));
  const order = { id: 1, status: 'pending', paymentMode: 'cash', items };
  const db = { products, orders: [order] };
  const stockState = () => products.map(({ stock, reserved }) => ({ stock, reserved }));
  const before = stockState();

  inventory.reserve(db.products, order.items);
  assert.deepEqual(stockState(), [{ stock: 5, reserved: 2 }, { stock: 2, reserved: 1 }]);

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(stockState(), before);
  assert.deepEqual(orders.cancel(db, order.id), {
    ok: false,
    error: 'Order #1 is already cancelled'
  });
  assert.deepEqual(stockState(), before);
});

test('checkout rejects a combined quantity above sellable stock across repeated lines', () => {
  const product = { ...lastUnit, stock: 5, reserved: 2 };
  const items = [{ id: 1, qty: 2 }, { id: 1, qty: 2 }];

  assert.deepEqual(inventory.check([product], items), {
    ok: false,
    msg: 'Notebook is out of stock (3 sellable available)'
  });
});

test('cancellation with a missing product leaves the order and stock untouched', () => {
  const product = { ...lastUnit, stock: 3, reserved: 1 };
  const items = [
    { id: 1, sku: 'NOTE-1', name: 'Notebook', hsn: '4820', price: 50, qty: 1 },
    { id: 2, sku: 'NOTE-2', name: 'Notepad', hsn: '4820', price: 25, qty: 2 }
  ];
  const order = { id: 1, status: 'pending', paymentMode: 'cash', items };
  const db = { products: [product], orders: [order] };
  const before = structuredClone(db);

  const result = orders.cancel(db, order.id);
  assert.deepEqual({ db, ok: result.ok }, { db: before, ok: false });
  assert.match(result.error, /product 2/i);
});

test('checkout can exhaust sellable stock across repeated lines and cancel the completed order', () => {
  const product = { ...lastUnit, stock: 5, reserved: 2 };
  const items = [
    { id: 1, sku: 'NOTE-1', name: 'Notebook', hsn: '4820', price: 50, qty: 1 },
    { id: '1', sku: 'NOTE-1', name: 'Notebook', hsn: '4820', price: 50, qty: 2 }
  ];
  const order = { id: 1, status: 'completed', paymentMode: 'cash', items };
  const db = { products: [product], orders: [order] };
  const before = { ...product };

  assert.deepEqual(inventory.check(db.products, items), { ok: true });
  inventory.reserve(db.products, items);
  assert.equal(product.stock, product.reserved);
  assert.deepEqual(inventory.check(db.products, [{ id: 1, qty: 1 }]), {
    ok: false,
    msg: 'Notebook is out of stock (0 sellable available)'
  });

  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.deepEqual(product, before);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.deepEqual(product, before);
});

test('checkout rejects an unknown product', () => {
  assert.deepEqual(inventory.check([lastUnit], [{ id: 99, qty: 1 }]), {
    ok: false,
    msg: 'Unknown product 99'
  });
});
