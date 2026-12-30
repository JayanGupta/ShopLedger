const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved, id = 7) {
  return { id, sku: `TEST-${String(id).padStart(3, '0')}`, name: `Test Product ${id}`, stock, reserved };
}

function routeShapedItem(qty, id = 7) {
  return {
    id,
    sku: `TEST-${String(id).padStart(3, '0')}`,
    name: `Test Product ${id}`,
    hsn: '1006',
    price: 10,
    qty
  };
}

test('FIXED BEHAVIOUR: inventory.check allows qty 1 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [routeShapedItem(1)]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty 2 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [routeShapedItem(2)]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /1 sellable available/);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty 0 when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [routeShapedItem(0)]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: inventory.check allows the last unreserved unit', () => {
  const result = inventory.check([product(4, 3)], [routeShapedItem(1)]);
  assert.deepEqual(result, { ok: true });
  assert.equal(inventory.check([product(4, 3)], [routeShapedItem(2)]).ok, false);
});

test('FIXED BEHAVIOUR: cancelling a pending order restores stock from route-shaped items once', () => {
  const item = routeShapedItem(2);
  const db = {
    products: [product(10, 3)],
    orders: [{
      id: 1001,
      status: 'pending',
      paymentMode: 'cash',
      items: [item]
    }]
  };

  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const cancelled = orders.cancel(db, 1001, 'test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const cancelledAgain = orders.cancel(db, 1001, 'duplicate cancellation');

  assert.deepEqual(before, { stock: 10, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 8, reserved: 3 });
  assert.equal(cancelled.ok, true);
  assert.deepEqual(afterCancel, { stock: 10, reserved: 3 });
  assert.equal(cancelledAgain.ok, false);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    afterCancel
  );
});

test('FIX REQUIRED: exact sellable quantity is allowed and cancellation restores stock once', () => {
  const products = [product(4, 3)];
  assert.deepEqual(inventory.check(products, [routeShapedItem(1)]), { ok: true });
  assert.equal(inventory.check(products, [routeShapedItem(2)]).ok, false);

  const item = routeShapedItem(1);
  const db = {
    products: [product(4, 3)],
    orders: [{
      id: 1002,
      status: 'pending',
      paymentMode: 'cash',
      items: [item]
    }]
  };
  inventory.reserve(db.products, [item]);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 3, reserved: 3 }
  );

  assert.equal(orders.cancel(db, 1002, 'test cancellation').ok, true);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 4, reserved: 3 }
  );
  assert.equal(orders.cancel(db, 1002, 'duplicate cancellation').ok, false);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 4, reserved: 3 }
  );
});

test('FIXED BEHAVIOUR: multi-item Khata cancellation restores stock and reverses debit once', () => {
  const items = [routeShapedItem(2, 7), routeShapedItem(1, 8)];
  const db = {
    products: [product(10, 2, 7), product(5, 1, 8)],
    customers: [{
      id: 1,
      name: 'In-memory Khata customer',
      openingBalance: 10,
      totalBilled: 100,
      totalSettled: 20,
      balance: 90
    }],
    orders: [{
      id: 1003,
      status: 'pending',
      paymentMode: 'khata',
      customerId: 1,
      total: 50,
      items
    }]
  };

  assert.equal(Object.hasOwn(items[0], 'productId'), false);
  inventory.reserve(db.products, items);
  assert.deepEqual(db.products.map(({ stock, reserved }) => ({ stock, reserved })), [
    { stock: 8, reserved: 2 },
    { stock: 4, reserved: 1 }
  ]);

  assert.equal(orders.cancel(db, 1003, 'Khata cancellation').ok, true);
  assert.deepEqual(db.products.map(({ stock, reserved }) => ({ stock, reserved })), [
    { stock: 10, reserved: 2 },
    { stock: 5, reserved: 1 }
  ]);
  assert.equal(db.customers[0].totalBilled, 50);
  assert.equal(db.customers[0].balance, 40);

  assert.equal(orders.cancel(db, 1003, 'repeat cancellation').ok, false);
  assert.deepEqual(db.products.map(({ stock, reserved }) => ({ stock, reserved })), [
    { stock: 10, reserved: 2 },
    { stock: 5, reserved: 1 }
  ]);
  assert.equal(db.customers[0].totalBilled, 50);
  assert.equal(db.customers[0].balance, 40);
});

test('CURRENT BEHAVIOUR: productId-only release decreases reservation without changing stock', () => {
  const products = [product(10, 3)];
  inventory.release(products, [{ productId: 7, qty: 2 }]);
  assert.deepEqual({ stock: products[0].stock, reserved: products[0].reserved }, {
    stock: 10,
    reserved: 1
  });
});

// Duplicate cart lines must share the same sellable stock budget.
test('FIXED BEHAVIOUR: duplicate product lines cannot oversell combined stock', () => {
  const products = [{ id: 1, name: 'Demo', stock: 4, reserved: 3 }];
  const over = [{ id: 1, qty: 1 }, { id: 1, qty: 1 }];
  assert.equal(inventory.check(products, over).ok, false);
  assert.equal(products[0].stock, 4);
  products[0].stock = 5;
  assert.equal(inventory.check(products, over).ok, true);
  inventory.reserve(products, over);
  assert.equal(products[0].stock, 3);
  assert.equal(products[0].reserved, 3);
});
