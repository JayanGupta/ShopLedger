'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function makeProduct(overrides) {
  return Object.assign({
    id: 7,
    sku: 'SKU-7',
    name: 'Test Item',
    hsn: '1006',
    price: 100,
    stock: 1,
    reserved: 0
  }, overrides || {});
}

// Keep the line-item shape identical to the object assembled in routes/orders.js.
function makeOrderLine(product, qty) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: qty
  };
}

function stockState(product) {
  return { stock: product.stock, reserved: product.reserved };
}

function makePendingOrderDb(product, item) {
  return {
    products: [product],
    orders: [{
      id: 7001,
      date: '15/03/2022',
      customer: 'Walk-in',
      paymentMode: 'cash',
      status: 'pending',
      items: [item],
      total: item.price * item.qty
    }]
  };
}

test('CURRENT BEHAVIOUR: inventory.check allows qty equal to one sellable unit', () => {
  const product = makeProduct({ stock: 1, reserved: 0 });

  assert.deepEqual(inventory.check([product], [{ id: 7, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty greater than one sellable unit', () => {
  const product = makeProduct({ stock: 1, reserved: 0 });

  assert.deepEqual(inventory.check([product], [{ id: 7, qty: 2 }]), {
    ok: false,
    msg: 'Test Item is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty zero when one unit is sellable', () => {
  const product = makeProduct({ stock: 1, reserved: 0 });

  assert.deepEqual(inventory.check([product], [{ id: 7, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: stock 4 with reserved 3 allows qty equal to remaining sellable stock', () => {
  const product = makeProduct({ stock: 4, reserved: 3 });

  assert.deepEqual(inventory.check([product], [{ id: 7, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserve then cancel restores stock and preserves reserved units', () => {
  const product = makeProduct({ stock: 8, reserved: 2 });
  const item = makeOrderLine(product, 2);
  const db = makePendingOrderDb(product, item);
  const before = stockState(product);

  inventory.reserve(db.products, [item]);
  const afterReserve = stockState(product);
  const cancellation = orders.cancel(db, 7001, 'characterization');
  const afterCancel = stockState(product);

  assert.equal(cancellation.ok, true);
  assert.equal(cancellation.order.status, 'cancelled');
  assert.deepEqual({ before: before, afterReserve: afterReserve, afterCancel: afterCancel }, {
    before: { stock: 8, reserved: 2 },
    afterReserve: { stock: 6, reserved: 2 },
    afterCancel: { stock: 8, reserved: 2 }
  });
});

test('inventory.check allows the exact sellable quantity and rejects anything above it', () => {
  const product = makeProduct({ stock: 1, reserved: 0 });

  assert.deepEqual(inventory.check([product], [{ id: 7, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([product], [{ id: 7, qty: 2 }]).ok, false);
});

test('cancelling a pending order restores stock exactly once', () => {
  const product = makeProduct({ stock: 1, reserved: 0 });
  const item = makeOrderLine(product, 1);
  const db = makePendingOrderDb(product, item);

  inventory.reserve(db.products, [item]);
  assert.deepEqual(stockState(product), { stock: 0, reserved: 0 });

  const cancellation = orders.cancel(db, 7001, 'correct behavior');
  assert.equal(cancellation.ok, true);
  assert.deepEqual(stockState(product), { stock: 1, reserved: 0 });

  const repeatedCancellation = orders.cancel(db, 7001, 'repeat');
  assert.equal(repeatedCancellation.ok, false);
  assert.deepEqual(stockState(product), { stock: 1, reserved: 0 });
});

