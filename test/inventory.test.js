'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function makeProduct() {
  return {
    id: 7,
    sku: 'SKU-007',
    name: 'Characterization Product',
    hsn: '1234',
    price: 100,
    stock: 4,
    reserved: 3
  };
}

function makePendingOrderDb() {
  const product = makeProduct();
  const order = {
    id: 101,
    date: '26/12/2026',
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'pending',
    items: [{
      id: product.id,
      sku: product.sku,
      name: product.name,
      hsn: product.hsn,
      price: product.price,
      qty: 1
    }],
    coupon: '',
    subtotal: 100,
    discount: 0,
    tax: 0,
    total: 100
  };

  return {
    products: [product],
    orders: [order],
    nextOrderId: 102,
    customers: [],
    settlements: []
  };
}

test('CURRENT BEHAVIOUR: one unit can be checked when stock is 4 and reserved is 3', function () {
  const product = makeProduct();
  assert.equal(inventory.getSellableStock(product), 1);
  assert.deepEqual(inventory.check([product], [{ id: 7, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: two units are rejected when only one unit is sellable', function () {
  const product = makeProduct();
  const result = inventory.check([product], [{ id: 7, qty: 2 }]);

  assert.equal(result.ok, false);
  assert.match(result.msg, /1 sellable available/);
});

test('CURRENT BEHAVIOUR: inventory.check accepts zero quantity; route-level validation must reject it', function () {
  const product = makeProduct();
  assert.deepEqual(inventory.check([product], [{ id: 7, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserve then cancel restores physical stock and leaves reserved quantity unchanged', function () {
  const db = makePendingOrderDb();
  const product = db.products[0];
  const order = db.orders[0];

  const before = { stock: product.stock, reserved: product.reserved };
  inventory.reserve(db.products, order.items);
  const afterReserve = { stock: product.stock, reserved: product.reserved };

  const result = orders.cancel(db, order.id, 'Characterization cancellation');
  const afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
});

test('CURRENT BEHAVIOUR: cancelling an already cancelled order does not restore stock a second time', function () {
  const db = makePendingOrderDb();
  const order = db.orders[0];

  inventory.reserve(db.products, order.items);
  assert.equal(orders.cancel(db, order.id, 'First cancellation').ok, true);
  const afterFirstCancel = db.products[0].stock;

  const second = orders.cancel(db, order.id, 'Second cancellation');

  assert.equal(second.ok, false);
  assert.match(second.error, /already cancelled/);
  assert.equal(db.products[0].stock, afterFirstCancel);
});

test('REGRESSION: consuming the final sellable unit prevents a second sale', function () {
  const product = makeProduct();
  const finalUnit = [{ id: product.id, qty: 1 }];

  assert.equal(inventory.getSellableStock(product), 1);
  assert.equal(inventory.check([product], finalUnit).ok, true);

  inventory.reserve([product], finalUnit);

  assert.equal(product.stock, 3);
  assert.equal(product.reserved, 3);
  assert.equal(inventory.getSellableStock(product), 0);

  const secondSale = inventory.check([product], finalUnit);
  assert.equal(secondSale.ok, false);
  assert.match(secondSale.msg, /0 sellable available/);
});

test('REGRESSION: cancellation restores exactly the final sellable unit for a new sale', function () {
  const db = makePendingOrderDb();
  const product = db.products[0];
  const order = db.orders[0];
  const finalUnit = [{ id: product.id, qty: 1 }];

  inventory.reserve(db.products, finalUnit);
  assert.equal(inventory.getSellableStock(product), 0);
  assert.equal(inventory.check(db.products, finalUnit).ok, false);

  const cancelled = orders.cancel(db, order.id, 'Restore final sellable unit');
  assert.equal(cancelled.ok, true);
  assert.equal(product.stock, 4);
  assert.equal(product.reserved, 3);
  assert.equal(inventory.getSellableStock(product), 1);
  assert.equal(inventory.check(db.products, finalUnit).ok, true);
});

