const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 1, name: 'Test Item', stock, reserved, price: 10 };
}

function routeLine(qty) {
  return { id: 1, sku: 'TEST-001', name: 'Test Item', hsn: '1006', price: 10, qty: qty };
}

test('CURRENT BEHAVIOUR: inventory.check allows buying exactly one remaining sellable unit', () => {
  const result = inventory.check([product(1, 0)], [{ id: 1, qty: 1 }]);
  assert.equal(result.ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check rejects quantities above one and accepts zero', () => {
  const products = [product(1, 0)];
  assert.equal(inventory.check(products, [{ id: 1, qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 1, qty: 0 }]).ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check treats stock 4 reserved 3 as one sellable unit and allows qty 1', () => {
  const result = inventory.check([product(4, 3)], [{ id: 1, qty: 1 }]);
  assert.equal(inventory.getSellableStock(product(4, 3)), 1);
  assert.equal(result.ok, true);
});

test('CURRENT BEHAVIOUR: cancelling a reserved order restores stock and leaves reserved stock unchanged', () => {
  const products = [product(5, 2)];
  const db = {
    nextOrderId: 1001,
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 10,
      items: [routeLine(2)]
    }],
    products,
    customers: [],
    settlements: []
  };

  assert.deepEqual({ stock: products[0].stock, reserved: products[0].reserved }, { stock: 5, reserved: 2 });
  inventory.reserve(products, db.orders[0].items);
  assert.deepEqual({ stock: products[0].stock, reserved: products[0].reserved }, { stock: 3, reserved: 2 });

  const result = orders.cancel(db, 1001, 'test cancellation');
  assert.equal(result.ok, true);
  assert.deepEqual({ stock: products[0].stock, reserved: products[0].reserved }, { stock: 5, reserved: 2 });
  assert.equal(db.orders[0].status, 'cancelled');
});

test('inventory fix: exact sellable quantity is allowed and cancellation restores stock once', () => {
  const products = [product(5, 2)];
  const db = {
    nextOrderId: 1001,
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      customerId: null,
      total: 20,
      items: [routeLine(2)]
    }],
    products,
    customers: [],
    settlements: []
  };

  assert.equal(inventory.check(products, [{ id: 1, qty: 3 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 1, qty: 4 }]).ok, false);
  inventory.reserve(products, db.orders[0].items);
  assert.deepEqual({ stock: products[0].stock, reserved: products[0].reserved }, { stock: 3, reserved: 2 });

  assert.equal(orders.cancel(db, 1001, 'test cancellation').ok, true);
  assert.deepEqual({ stock: products[0].stock, reserved: products[0].reserved }, { stock: 5, reserved: 2 });
  assert.equal(orders.cancel(db, 1001, 'duplicate cancellation').ok, false);
  assert.deepEqual({ stock: products[0].stock, reserved: products[0].reserved }, { stock: 5, reserved: 2 });
});
