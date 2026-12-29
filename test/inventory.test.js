const test = require('node:test');
const assert = require('node:assert/strict');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'SKU-7', name: 'Test product', price: 10, stock, reserved };
}

test('CURRENT BEHAVIOUR: qty 2 is rejected when sellable stock is 1', () => {
  const result = inventory.check([product(1, 0)], [{ id: 7, qty: 2 }]);
  assert.deepEqual(result, {
    ok: false,
    msg: 'Test product is out of stock (1 sellable available)'
  });
});

test('CURRENT BEHAVIOUR: qty 0 is accepted when sellable stock is 1', () => {
  assert.deepEqual(inventory.check([product(1, 0)], [{ id: 7, qty: 0 }]), { ok: true });
});

test('allows buying exactly the remaining sellable quantity', () => {
  assert.deepEqual(inventory.check([product(4, 3)], [{ id: 7, qty: 1 }]), { ok: true });
});

test('rejects combined duplicate product lines above sellable stock', () => {
  const result = inventory.check([product(1, 0)], [
    { id: 7, qty: 1 },
    { id: 7, qty: 1 }
  ]);
  assert.deepEqual(result, {
    ok: false,
    msg: 'Test product is out of stock (1 sellable available)'
  });
});

test('cancelling a pending order restores physical stock exactly once', () => {
  const item = { id: 7, sku: 'SKU-7', name: 'Test product', hsn: '1006', price: 10, qty: 3 };
  const db = {
    products: [product(8, 2)],
    orders: [{ id: 1001, status: 'pending', paymentMode: 'cash', items: [item], total: 30 }]
  };
  const p = db.products[0];
  const before = { stock: p.stock, reserved: p.reserved };

  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  assert.deepEqual(afterReserve, { stock: 5, reserved: 2 });

  const firstCancel = orders.cancel(db, 1001, 'test cancellation');
  assert.equal(firstCancel.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 2 });

  const secondCancel = orders.cancel(db, 1001, 'duplicate cancellation');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 8, reserved: 2 });
  assert.deepEqual(before, { stock: 8, reserved: 2 });
});
