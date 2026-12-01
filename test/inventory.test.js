'use strict';

const test = require('node:test');
const assert = require('node:assert');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('inventory.check allows exactly the sellable quantity and rejects excess', function () {
  const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];

  assert.deepStrictEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.deepStrictEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Rice is out of stock (1 sellable available)'
  });
  assert.deepStrictEqual(inventory.check(products, [{ id: 1, qty: 0 }]), { ok: true });
});

test('inventory.check accounts for reserved units and allows the remaining sellable stock', function () {
  const products = [{ id: 2, name: 'Dal', stock: 4, reserved: 3 }];

  assert.strictEqual(inventory.getSellableStock(products[0]), 1);
  assert.deepStrictEqual(inventory.check(products, [{ id: 2, qty: 1 }]), { ok: true });
});

test('cancelling a pending order restores stock after reserve', function () {
  const product = {
    id: 3,
    sku: 'SKU-3',
    name: 'Tea',
    hsn: '0902',
    price: 120,
    stock: 10,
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
  const db = {
    products: [product],
    orders: [{ id: 42, date: '15/03/2022', status: 'pending', items: items }]
  };
  const before = { stock: product.stock, reserved: product.reserved };

  inventory.reserve(db.products, items);
  const afterReserve = { stock: product.stock, reserved: product.reserved };

  const result = orders.cancel(db, 42, 'test cancellation');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.order.status, 'cancelled');
  assert.deepStrictEqual(before, { stock: 10, reserved: 3 });
  assert.deepStrictEqual(afterReserve, { stock: 8, reserved: 3 });
  assert.deepStrictEqual(afterCancel, { stock: 10, reserved: 3 });
});

test('Correct behaviour: sellable quantity is allowed and cancellation restores stock exactly once', function () {
  const products = [{ id: 1, name: 'Rice', stock: 1, reserved: 0 }];
  assert.deepStrictEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
  assert.strictEqual(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);

  const product = { id: 3, sku: 'SKU-3', name: 'Tea', hsn: '0902', price: 120, stock: 10, reserved: 3 };
  const items = [{ id: product.id, sku: product.sku, name: product.name, hsn: product.hsn, price: product.price, qty: 2 }];
  const db = { products: [product], orders: [{ id: 42, date: '15/03/2022', status: 'pending', items: items }] };

  inventory.reserve(db.products, items);
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 8, reserved: 3 });
  assert.strictEqual(orders.cancel(db, 42, 'test cancellation').ok, true);
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 10, reserved: 3 });
  assert.strictEqual(orders.cancel(db, 42, 'second cancellation').ok, false);
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 10, reserved: 3 });
});
