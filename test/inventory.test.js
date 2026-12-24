const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(overrides) {
  return Object.assign({
    id: 1,
    name: 'Test Rice',
    stock: 1,
    reserved: 0,
    price: 100
  }, overrides);
}

function routeLineItem(qty) {
  return {
    id: 1,
    sku: 'TEST-001',
    name: 'Test Rice',
    hsn: '1006',
    price: 100,
    qty: qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check allows qty 1 when sellable stock is 1', () => {
  const result = inventory.check([product()], [routeLineItem(1)]);

  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const result = inventory.check([product()], [routeLineItem(2)]);

  assert.equal(result.ok, false);
  assert.match(result.msg, /out of stock/);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const result = inventory.check([product()], [routeLineItem(0)]);

  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check treats stock 4 reserved 3 as one sellable unit and allows qty 1', () => {
  const result = inventory.check(
    [product({ stock: 4, reserved: 3 })],
    [routeLineItem(1)]
  );

  assert.equal(inventory.getSellableStock(product({ stock: 4, reserved: 3 })), 1);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending route-shaped order restores stock once', () => {
  const db = {
    products: [product({ stock: 5, reserved: 2 })],
    orders: [{
      id: 101,
      date: '24/12/2026',
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [routeLineItem(1)],
      total: 100
    }]
  };

  const before = {
    stock: db.products[0].stock,
    reserved: db.products[0].reserved
  };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = {
    stock: db.products[0].stock,
    reserved: db.products[0].reserved
  };

  const result = orders.cancel(db, 101, 'test cancellation');
  const afterCancel = {
    stock: db.products[0].stock,
    reserved: db.products[0].reserved
  };

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.equal(result.ok, true);
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
  assert.equal(db.orders[0].status, 'cancelled');
  assert.equal(orders.cancel(db, 101, 'duplicate cancellation').ok, false);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 5, reserved: 2 }
  );
});

test('CORRECT BEHAVIOUR: inventory.check allows exactly the remaining sellable quantity and rejects more', () => {
  const products = [product({ stock: 4, reserved: 3 })];

  assert.deepEqual(inventory.check(products, [routeLineItem(1)]), { ok: true });
  assert.equal(inventory.check(products, [routeLineItem(2)]).ok, false);
  assert.deepEqual(inventory.check(products, [routeLineItem(0)]), { ok: true });
});

test('CORRECT BEHAVIOUR: cancelling a reserved route-shaped order restores stock exactly once', () => {
  const db = {
    products: [product({ stock: 5, reserved: 2 })],
    orders: [{
      id: 102,
      date: '24/12/2026',
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [routeLineItem(1)],
      total: 100
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 4, reserved: 2 }
  );

  const firstCancel = orders.cancel(db, 102, 'test cancellation');
  assert.equal(firstCancel.ok, true);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 5, reserved: 2 }
  );

  const secondCancel = orders.cancel(db, 102, 'duplicate cancellation');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 5, reserved: 2 }
  );
});
