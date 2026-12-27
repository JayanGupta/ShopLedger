'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet', hsn: '2106', price: 180, stock, reserved };
}

function routeLine(qty) {
  // Matches the line item built in routes/orders.js.
  return { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet', hsn: '2106', price: 180, qty };
}

test('CURRENT BEHAVIOUR: inventory.check allows buying exactly one sellable unit', () => {
  const result = inventory.check([product(1, 0)], [routeLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects buying more than one sellable unit', () => {
  const result = inventory.check([product(1, 0)], [routeLine(2)]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /1 sellable available/);
});

test('CURRENT BEHAVIOUR: inventory.check accepts a zero quantity when stock is available', () => {
  const result = inventory.check([product(1, 0)], [routeLine(0)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check allows the one unit remaining after reservation', () => {
  const result = inventory.check([product(4, 3)], [routeLine(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: cancelling pending order returns order quantity to stock', () => {
  const db = {
    products: [product(10, 3)],
    orders: [{
      id: 2001,
      date: '15/03/2022',
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [routeLine(2)],
      coupon: '',
      subtotal: 360,
      discount: 0,
      tax: 64.8,
      total: 424.8
    }]
  };
  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const cancellation = orders.cancel(db, 2001, 'test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.deepEqual(before, { stock: 10, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 8, reserved: 3 });
  assert.equal(cancellation.ok, true);
  assert.deepEqual(afterCancel, { stock: 10, reserved: 3 });
});

test('a customer can buy exactly the remaining sellable quantity, but not more', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [routeLine(1)]), { ok: true });
  assert.equal(inventory.check([product(1, 0)], [routeLine(2)]).ok, false);
});

test('cancelling a pending order restores stock exactly once', () => {
  const db = {
    products: [product(10, 3)],
    orders: [{
      id: 2002,
      date: '15/03/2022',
      customer: 'Walk-in',
      customerId: null,
      paymentMode: 'cash',
      status: 'pending',
      items: [routeLine(2)],
      coupon: '',
      subtotal: 360,
      discount: 0,
      tax: 64.8,
      total: 424.8
    }]
  };
  inventory.reserve(db.products, db.orders[0].items);
  assert.deepEqual({ stock: db.products[0].stock, reserved: db.products[0].reserved }, { stock: 8, reserved: 3 });

  const first = orders.cancel(db, 2002, 'test cancellation');
  const afterFirstCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const second = orders.cancel(db, 2002, 'duplicate cancellation');
  const afterSecondCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };

  assert.equal(first.ok, true);
  assert.deepEqual(afterFirstCancel, { stock: 10, reserved: 3 });
  assert.equal(second.ok, false);
  assert.deepEqual(afterSecondCancel, { stock: 10, reserved: 3 });
});
