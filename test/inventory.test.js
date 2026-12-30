'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function makeProduct(stock, reserved) {
  return {
    id: 41,
    sku: 'TEST-041',
    name: 'Test Product',
    category: 'Test',
    unit: 'unit',
    hsn: '1006',
    price: 100,
    stock,
    reserved,
    reorderLevel: 1
  };
}

function makeLineItem(product, qty) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty
  };
}

test('inventory.check accepts quantity equal to one sellable unit after the fix', function () {
  const product = makeProduct(1, 0);
  assert.deepStrictEqual(inventory.check([product], [makeLineItem(product, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantity above one sellable unit', function () {
  const product = makeProduct(1, 0);
  assert.deepStrictEqual(inventory.check([product], [makeLineItem(product, 2)]), {
    ok: false,
    msg: 'Test Product is out of stock (1 sellable available)'
  });
});

test('inventory.check rejects a zero quantity after the fix', function () {
  const product = makeProduct(1, 0);
  assert.deepStrictEqual(inventory.check([product], [makeLineItem(product, 0)]), {
    ok: false,
    msg: 'Test Product has an invalid quantity'
  });
});

test('inventory.check accepts the one sellable unit when stock 4 has 3 reserved', function () {
  const product = makeProduct(4, 3);
  assert.deepStrictEqual(inventory.check([product], [makeLineItem(product, 1)]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects two units when stock 4 has 3 reserved', function () {
  const product = makeProduct(4, 3);
  assert.deepStrictEqual(inventory.check([product], [makeLineItem(product, 2)]), {
    ok: false,
    msg: 'Test Product is out of stock (1 sellable available)'
  });
});

test('reserve subtracts physical stock and cancellation restores it exactly once', function () {
  const product = makeProduct(4, 3);
  const item = makeLineItem(product, 1);
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      date: '01/02/2022',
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
    }],
    customers: [],
    settlements: [],
    nextOrderId: 1002,
    nextSettlementId: 501
  };

  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 3 });

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 3, reserved: 3 });

  const cancelled = orders.cancel(db, 1001, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 3 });

  const cancelledAgain = orders.cancel(db, 1001, 'repeat cancellation');
  assert.deepStrictEqual(cancelledAgain, {
    ok: false,
    error: 'Order #1001 is already cancelled'
  });
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 3 });
});

test('inventory.check accepts the exact available sellable quantity', function () {
  const product = makeProduct(1, 0);
  assert.deepStrictEqual(inventory.check([product], [makeLineItem(product, 1)]), { ok: true });
});

test('inventory.check accepts one unit when three of four physical units are reserved', function () {
  const product = makeProduct(4, 3);
  assert.deepStrictEqual(inventory.check([product], [makeLineItem(product, 1)]), { ok: true });
});

test('inventory.check rejects invalid quantities without permitting an oversell', function () {
  const product = makeProduct(1, 0);
  for (const qty of [0, -1, 1.5, NaN, 'not-a-number', null, true]) {
    assert.equal(inventory.check([product], [makeLineItem(product, qty)]).ok, false, `qty=${String(qty)}`);
  }
});

test('cancelling a reserved order restores physical stock exactly once', function () {
  const product = makeProduct(4, 3);
  const item = makeLineItem(product, 1);
  const db = {
    products: [product],
    orders: [{
      id: 1001,
      date: '01/02/2022',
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
    }],
    customers: [],
    settlements: [],
    nextOrderId: 1002,
    nextSettlementId: 501
  };

  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 3 });
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 3, reserved: 3 });

  const cancelled = orders.cancel(db, 1001, 'test cancellation');
  assert.equal(cancelled.ok, true);
  assert.equal(cancelled.order.status, 'cancelled');
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 3 });

  const cancelledAgain = orders.cancel(db, 1001, 'repeat cancellation');
  assert.deepStrictEqual(cancelledAgain, {
    ok: false,
    error: 'Order #1001 is already cancelled'
  });
  assert.deepStrictEqual({ stock: product.stock, reserved: product.reserved }, { stock: 4, reserved: 3 });
});

test('inventory.check rejects duplicate product lines whose combined quantity exceeds sellable stock', function () {
  const product = makeProduct(1, 0);
  assert.equal(inventory.check([product], [makeLineItem(product, 1), makeLineItem(product, 1)]).ok, false);
});
