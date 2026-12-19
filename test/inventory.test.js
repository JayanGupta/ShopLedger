'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return {
    id: 1,
    sku: 'TEST-001',
    name: 'Test item',
    hsn: '1006',
    price: 10,
    stock,
    reserved
  };
}

// Matches the item fields pushed into orders by routes/orders.js.
function orderLine(qty) {
  return {
    id: 1,
    sku: 'TEST-001',
    name: 'Test item',
    hsn: '1006',
    price: 10,
    qty
  };
}

test('CURRENT BEHAVIOUR: inventory.check accepts buying exactly one sellable unit', () => {
  const products = [product(1, 0)];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check also rejects qty above sellable stock', () => {
  const products = [product(1, 0)];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 2 }]), {
    ok: false,
    msg: 'Test item is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: inventory.check accepts zero quantity when sellable stock is one', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [{ id: 1, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: reserved units reduce sellable stock and exact remainder is purchasable', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.deepEqual(inventory.check([p], [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([p], [{ id: 1, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check([p], [{ id: 1, qty: 0 }]), { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling a pending order restores stock once from route-shaped line items', () => {
  const p = product(6, 2);
  const db = {
    products: [p],
    orders: [{
      id: 50,
      status: 'pending',
      paymentMode: 'cash',
      items: [orderLine(2)],
      total: 20
    }]
  };

  const beforeOrder = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const cancellation = orders.cancel(db, 50, 'characterization');
  const afterCancel = { stock: p.stock, reserved: p.reserved };
  const repeatedCancellation = orders.cancel(db, 50, 'second attempt');
  const afterRepeatedCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(beforeOrder, { stock: 6, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 4, reserved: 2 });
  assert.equal(cancellation.ok, true);
  assert.deepEqual(afterCancel, { stock: 6, reserved: 2 });
  assert.equal(repeatedCancellation.ok, false);
  assert.deepEqual(afterRepeatedCancel, { stock: 6, reserved: 2 });
});

test('INVENTORY CORRECTNESS: exact sellable quantity can be bought and cancellation restores stock once', () => {
  const oneSellable = product(1, 0);
  assert.deepEqual(inventory.check([oneSellable], [{ id: 1, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([oneSellable], [{ id: 1, qty: 2 }]).ok, false);

  const p = product(6, 2);
  const db = {
    products: [p],
    orders: [{
      id: 51,
      status: 'pending',
      paymentMode: 'cash',
      items: [orderLine(2)],
      total: 20
    }]
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 2 });

  const cancellation = orders.cancel(db, 51, 'correctness check');
  assert.equal(cancellation.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 6, reserved: 2 });

  const repeatedCancellation = orders.cancel(db, 51, 'second attempt');
  assert.equal(repeatedCancellation.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 6, reserved: 2 });
});
