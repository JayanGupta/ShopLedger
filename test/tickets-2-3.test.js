'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const dates = require('../lib/dates');
const inventory = require('../lib/inventory');
const ledger = require('../lib/ledger');
const orders = require('../lib/orders');

test('Ticket 2: order history sorts and filters dates chronologically', function () {
  const db = {
    orders: [
      { id: 1004, date: '30/01/2022' },
      { id: 1001, date: '28/12/2021' },
      { id: 1008, date: '15/03/2022' },
      { id: 1007, date: '04/03/2022' }
    ]
  };

  assert.deepEqual(orders.list(db, {}).map(function (order) { return order.id; }),
    [1008, 1007, 1004, 1001]);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-01-31' })
    .map(function (order) { return order.id; }), [1004]);
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
});

test('Ticket 2: settlement amount from JSON stays numeric and updates balance', function () {
  const customer = {
    id: 9,
    name: 'Meera Joshi',
    openingBalance: 450,
    totalBilled: 1982.01,
    totalSettled: 1200
  };
  const db = { customers: [customer], nextSettlementId: 505, settlements: [] };

  const result = ledger.recordSettlement(db, 9, '500', 'upi', 'Workshop test');

  assert.equal(result.ok, true);
  assert.equal(customer.totalSettled, 1700);
  assert.equal(customer.balance, 732.01);
  assert.equal(typeof result.settlement.amount, 'number');
});

test('Ticket 3: selling the exact remaining sellable quantity is allowed', function () {
  const products = [{ id: 1, name: 'Ghee', stock: 1, reserved: 0 }];
  assert.deepEqual(inventory.check(products, [{ id: 1, qty: 1 }]), { ok: true });
});

test('Ticket 3: cancelling restores stock once and preserves reservations', function () {
  const product = { id: 1, stock: 3, reserved: 1 };
  const db = {
    products: [product],
    orders: [{ id: 1007, date: '04/03/2022', status: 'pending', paymentMode: 'cash', items: [{ id: 1, qty: 2 }] }]
  };

  assert.equal(orders.cancel(db, 1007, 'test').ok, true);
  assert.equal(product.stock, 5);
  assert.equal(product.reserved, 1);
  assert.equal(orders.cancel(db, 1007, 'test').ok, false);
  assert.equal(product.stock, 5);
});
