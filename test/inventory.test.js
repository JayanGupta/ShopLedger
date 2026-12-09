const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function stockProduct(stock, reserved) {
  return { id: 5, name: 'Test Rice', stock, reserved };
}

test('FIXED BEHAVIOUR: inventory.check accepts qty equal to one sellable unit', () => {
  const result = inventory.check([stockProduct(1, 0)], [{ id: 5, qty: 1 }]);
  assert.deepEqual(result, { ok: true });
});

test('CURRENT BEHAVIOUR: inventory.check rejects qty greater than sellable stock', () => {
  const result = inventory.check([stockProduct(1, 0)], [{ id: 5, qty: 2 }]);
  assert.equal(result.ok, false);
  assert.match(result.msg, /out of stock/);
});

test('CURRENT BEHAVIOUR: inventory.check accepts qty zero for a sellable product', () => {
  const result = inventory.check([stockProduct(1, 0)], [{ id: 5, qty: 0 }]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: exactly the unreserved unit is sellable', () => {
  const result = inventory.check([stockProduct(4, 3)], [{ id: 5, qty: 1 }]);
  assert.deepEqual(result, { ok: true });
});

test('FIXED BEHAVIOUR: canceling a pending order restores stock once', () => {
  const item = {
    id: 5,
    sku: 'RICE-5',
    name: 'Test Rice',
    hsn: '1006',
    price: 10,
    qty: 2
  };
  const db = {
    products: [stockProduct(5, 2)],
    orders: [{
      id: 44,
      status: 'pending',
      paymentMode: 'cash',
      items: [item],
      total: 20
    }]
  };

  const before = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  inventory.reserve(db.products, [item]);
  const afterReserve = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const cancellation = orders.cancel(db, 44, 'test cancellation');
  const afterCancel = { stock: db.products[0].stock, reserved: db.products[0].reserved };
  const secondCancellation = orders.cancel(db, 44, 'repeat cancellation');

  assert.deepEqual(before, { stock: 5, reserved: 2 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 2 });
  assert.equal(cancellation.ok, true);
  assert.deepEqual(afterCancel, { stock: 5, reserved: 2 });
  assert.equal(secondCancellation.ok, false);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 5, reserved: 2 }
  );
});

test('CORRECT BEHAVIOUR: allow exactly the remaining sellable quantity, never more', () => {
  assert.deepEqual(inventory.check([stockProduct(1, 0)], [{ id: 5, qty: 1 }]), { ok: true });
  assert.equal(inventory.check([stockProduct(1, 0)], [{ id: 5, qty: 2 }]).ok, false);
  assert.deepEqual(inventory.check([stockProduct(4, 3)], [{ id: 5, qty: 1 }]), { ok: true });
});

test('CORRECT BEHAVIOUR: cancel restores order stock exactly once', () => {
  const item = {
    id: 5,
    sku: 'RICE-5',
    name: 'Test Rice',
    hsn: '1006',
    price: 10,
    qty: 2
  };
  const db = {
    products: [stockProduct(5, 2)],
    orders: [{
      id: 44,
      status: 'pending',
      paymentMode: 'cash',
      items: [item],
      total: 20
    }]
  };

  inventory.reserve(db.products, [item]);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 3, reserved: 2 }
  );

  assert.equal(orders.cancel(db, 44, 'test cancellation').ok, true);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 5, reserved: 2 }
  );

  assert.equal(orders.cancel(db, 44, 'repeat cancellation').ok, false);
  assert.deepEqual(
    { stock: db.products[0].stock, reserved: db.products[0].reserved },
    { stock: 5, reserved: 2 }
  );
});
