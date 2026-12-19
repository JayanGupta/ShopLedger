const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');

test('inventory allows selling the last sellable unit', () => {
  const products = [{ id: 1, name: 'Single unit', stock: 1, reserved: 0 }];

  const result = inventory.check(products, [{ id: 1, qty: 1 }]);

  assert.deepEqual(result, { ok: true });
});

test('cancelling an order restores its physical stock', () => {
  const db = {
    nextOrderId: 2,
    products: [{ id: 1, name: 'Single unit', stock: 0, reserved: 0 }],
    orders: [{
      id: 1,
      status: 'completed',
      items: [{ id: 1, qty: 1 }],
      paymentMode: 'cash',
      total: 10
    }]
  };

  const result = orders.cancel(db, 1, 'Customer changed mind');

  assert.equal(result.ok, true);
  assert.equal(db.products[0].stock, 1);
  assert.equal(db.products[0].reserved, 0);
});

test('order date filters and newest-first sorting use calendar order', () => {
  const db = {
    orders: [
      { id: 1, date: '15/11/2026', status: 'completed' },
      { id: 2, date: '02/12/2026', status: 'completed' }
    ]
  };

  const listed = orders.list(db, {});
  const filtered = orders.list(db, { from: '2026-12-01' });

  assert.deepEqual(listed.map((order) => order.id), [2, 1]);
  assert.deepEqual(filtered.map((order) => order.id), [2]);
});

test('string settlement amounts are normalized before updating the ledger', () => {
  const db = {
    nextSettlementId: 1,
    customers: [{
      id: 1,
      name: 'Customer',
      openingBalance: 50,
      totalBilled: 300,
      totalSettled: 0
    }]
  };

  const result = ledger.recordSettlement(db, 1, '100', 'upi', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(db.customers[0].totalSettled, 100);
  assert.equal(db.customers[0].balance, 250);
});
