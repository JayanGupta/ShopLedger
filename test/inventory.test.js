const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('FIXED BEHAVIOUR: inventory.check allows exactly sellable stock and rejects more', function () {
  const products = [{ id: 1, name: 'Last unit', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Last unit is out of stock (1 sellable available)'
  });
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('FIXED BEHAVIOUR: reserved units are excluded and remaining sellable stock can be bought', function () {
  const products = [{ id: 2, name: 'Held stock', stock: 4, reserved: 3 }];

  assert.equal(inventory.getSellableStock(products[0]), 1);
  assert.deepEqual(inventory.check(products, [{ id: 2, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 2, qty: 2 }]).ok, false);
});

test('FIXED BEHAVIOUR: cancelling a pending route-shaped order restores its stock once', function () {
  const product = {
    id: 3,
    sku: 'SKU-3',
    name: 'Rice',
    hsn: '1006',
    price: 100,
    stock: 4,
    reserved: 1
  };
  const item = {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 1
  };
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      date: '15/03/2022',
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [item],
      coupon: '',
      subtotal: 100,
      discount: 0,
      tax: 5,
      total: 105
    }]
  };

  const beforeOrder = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const result = orders.cancel(db, 1001, 'Characterization test');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.deepEqual(beforeOrder, { stock: 4, reserved: 1 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 1 });
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 4, reserved: 1 });

  const repeatedCancel = orders.cancel(db, 1001, 'Repeated characterization test');
  assert.equal(repeatedCancel.ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, afterCancel);
});

test('CORRECT BEHAVIOUR: inventory.check allows exactly sellable stock but rejects more', function () {
  const products = [{ id: 1, name: 'Last unit', stock: 1, reserved: 0 }];
  const reservedProducts = [{ id: 2, name: 'Held stock', stock: 4, reserved: 3 }];

  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check(reservedProducts, [{ id: 2, qty: 1 }]), { ok: true });
  assert.equal(inventory.check(reservedProducts, [{ id: 2, qty: 2 }]).ok, false);
});

test('CORRECT BEHAVIOUR: cancelling restores route-shaped order stock exactly once', function () {
  const product = {
    id: 3,
    sku: 'SKU-3',
    name: 'Rice',
    hsn: '1006',
    price: 100,
    stock: 4,
    reserved: 1
  };
  const item = {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: 1
  };
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      date: '15/03/2022',
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [item],
      coupon: '',
      subtotal: 100,
      discount: 0,
      tax: 5,
      total: 105
    }]
  };

  const beforeOrder = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: product.stock, reserved: product.reserved };
  const result = orders.cancel(db, 1001, 'Correct behavior test');
  const afterCancel = { stock: product.stock, reserved: product.reserved };
  const repeatedCancel = orders.cancel(db, 1001, 'Repeated correct behavior test');

  assert.deepEqual(beforeOrder, { stock: 4, reserved: 1 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 1 });
  assert.equal(result.ok, true);
  assert.deepEqual(afterCancel, { stock: 4, reserved: 1 });
  assert.equal(repeatedCancel.ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved }, afterCancel);
});
