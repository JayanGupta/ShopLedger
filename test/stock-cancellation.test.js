'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function cancellationDb(paymentMode) {
  return {
    products: [{ id: 7, name: 'Rice', stock: 8, reserved: 3 }],
    orders: [{
      id: 1008,
      date: '15/03/2022',
      customer: 'Meera Joshi',
      customerId: paymentMode === 'khata' ? 1 : null,
      paymentMode: paymentMode || 'cash',
      status: 'completed',
      items: [{ id: 7, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 25, qty: 2 }],
      total: 50
    }],
    customers: paymentMode === 'khata' ? [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 5,
      totalBilled: 120,
      totalSettled: 20,
      balance: 105
    }] : []
  };
}

test('Cancelling an order restores physical stock by the saved item id', () => {
  const db = cancellationDb('cash');
  const result = orders.cancel(db, 1008, 'Customer returned items');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Customer returned items');
  assert.equal(typeof result.order.cancelledAt, 'string');
  assert.equal(db.products[0].stock, 10);
  assert.equal(db.products[0].reserved, 3);
});

test('Cancelling a Khata order restores stock and reverses its customer debit', () => {
  const db = cancellationDb('khata');
  const result = orders.cancel(db, 1008, 'Returned');

  assert.equal(result.ok, true);
  assert.equal(db.products[0].stock, 10);
  assert.equal(db.products[0].reserved, 3);
  assert.equal(db.customers[0].totalBilled, 70);
  assert.equal(db.customers[0].balance, 55);
});

test('A cancelled order cannot restore stock a second time', () => {
  const db = cancellationDb('cash');

  assert.equal(orders.cancel(db, 1008, 'First cancellation').ok, true);
  const result = orders.cancel(db, 1008, 'Second cancellation');

  assert.equal(result.ok, false);
  assert.equal(db.products[0].stock, 10);
  assert.equal(db.products[0].reserved, 3);
});

test('Restoring an order does not change products that are not in the catalog', () => {
  const products = [{ id: 7, stock: 8, reserved: 3 }];

  inventory.restore(products, [{ id: 999, qty: 4 }]);

  assert.deepEqual(products, [{ id: 7, stock: 8, reserved: 3 }]);
});
