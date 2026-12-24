'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

test('Last sellable unit can be sold without touching reserved stock', () => {
  const products = [{ id: 1, stock: 4, reserved: 3 }];
  const items = [{ id: 1, qty: 1 }];
  assert.equal(inventory.check(products, items).ok, true);
  inventory.reserve(products, items);
  assert.equal(products[0].stock, 3);
  assert.equal(products[0].reserved, 3);
  assert.equal(inventory.check(products, items).ok, false);
});

test('Cannot oversell across duplicate product lines', () => {
  assert.equal(inventory.check([{ id: 1, stock: 4, reserved: 1 }],
    [{ id: 1, qty: 2 }, { id: '1', qty: 2 }]).ok, false);
});

test('Cancellation restores physical stock once and reverses Khata', () => {
  const db = {
    products: [{ id: 1, stock: 3, reserved: 2 }],
    orders: [{ id: 1007, status: 'pending', paymentMode: 'khata', customerId: 1,
      total: 100, items: [{ id: 1, qty: 2 }] }],
    customers: [{ id: 1, totalBilled: 100, totalSettled: 0, openingBalance: 0 }]
  };
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(db.products[0].stock, 5);
  assert.equal(db.products[0].reserved, 2);
  assert.equal(db.customers[0].totalBilled, 0);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.equal(db.products[0].stock, 5);
});
