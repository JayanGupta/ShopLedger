const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function products() {
  return [
    { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
    { id: 11, sku: 'SPC-001', name: 'Byadgi Chilli Powder', stock: 4, reserved: 3 }
  ];
}

test('the last sellable unit can be sold', function () {
  const list = products();
  const items = [{ id: 6, qty: 1 }];
  assert.equal(inventory.check(list, items).ok, true);
  inventory.reserve(list, items);
  assert.equal(list[0].stock, 0);
  assert.equal(inventory.getSellableStock(list[0]), 0);
});

test('wholesale reservations stay intact when selling sellable stock', function () {
  const list = products();
  const items = [{ id: 11, qty: 1 }];
  assert.equal(inventory.getSellableStock(list[1]), 1);
  assert.equal(inventory.check(list, items).ok, true);
  inventory.reserve(list, items);
  assert.equal(list[1].stock, 3);
  assert.equal(list[1].reserved, 3);
  assert.equal(inventory.getSellableStock(list[1]), 0);
});

test('quantities above sellable stock and duplicate lines are rejected', function () {
  const list = products();
  assert.equal(inventory.check(list, [{ id: 11, qty: 2 }]).ok, false);
  assert.equal(inventory.check(list, [{ id: 6, qty: 1 }, { id: 6, qty: 1 }]).ok, false);
});

test('cancelling a pending order restores physical stock and preserves wholesale holds', function () {
  const db = { products: products(), orders: [] };
  const items = [{ id: 6, qty: 1 }, { id: 11, qty: 1 }];
  inventory.reserve(db.products, items);
  db.orders.push({ id: 1007, status: 'pending', items, paymentMode: 'cash' });
  const result = orders.cancel(db, 1007, 'Customer request');
  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(result.order.cancelReason, 'Customer request');
  assert.deepEqual(db.products, products());
  assert.equal(inventory.getSellableStock(db.products[1]), 1);
});

test('repeated cancellation does not restore stock twice', function () {
  const db = { products: products(), orders: [{ id: 1007, status: 'pending', items: [{ id: 6, qty: 1 }] }] };
  inventory.reserve(db.products, db.orders[0].items);
  assert.equal(orders.cancel(db, 1007).ok, true);
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.equal(db.products[0].stock, 1);
  db.orders[0].status = 'CANCELLED';
  assert.equal(orders.cancel(db, 1007).ok, false);
  assert.equal(db.products[0].stock, 1);
});

test('legacy productId items restore physical stock without reducing unrelated reservations', function () {
  const db = { products: products(), orders: [{ id: 1, status: 'pending', items: [{ productId: 11, qty: 1 }] }] };
  db.products[1].stock = 3;
  assert.equal(orders.cancel(db, 1).ok, true);
  assert.equal(db.products[1].stock, 4);
  assert.equal(db.products[1].reserved, 3);
});

test('missing products and invalid quantities are rejected without partial restoration', function () {
  for (const invalid of [{ id: 99, qty: 1 }, { id: 11, qty: -1 }, { id: 11, qty: 'bad' }, { id: 11, qty: true }, null]) {
    const db = { products: products(), orders: [{ id: 1, status: 'pending', items: [{ id: 6, qty: 1 }, invalid] }] };
    const before = JSON.stringify(db);
    assert.equal(orders.cancel(db, 1).ok, false);
    assert.equal(JSON.stringify(db), before);
  }
  assert.equal(inventory.check(products(), [{ id: 99, qty: 1 }]).ok, false);
  assert.equal(inventory.check(products(), [{ id: 6, qty: 'bad' }]).ok, false);
});

test('invalid product stock and reservations cannot be sold or restored', function () {
  for (const stock of [undefined, null, '', 'bad', true, -1]) {
    const db = { products: [{ id: 1, stock }], orders: [{ id: 1, status: 'pending', items: [{ id: 1, qty: 1 }] }] };
    assert.equal(inventory.check(db.products, db.orders[0].items).ok, false);
    assert.equal(orders.cancel(db, 1).ok, false);
    assert.equal(db.orders[0].status, 'pending');
  }
  const db = {
    products: [{ id: 1, stock: 4, reserved: 'bad' }],
    orders: [{ id: 1, status: 'pending', items: [{ id: 1, qty: 1 }] }]
  };
  assert.equal(inventory.check(db.products, db.orders[0].items).ok, false);
  assert.equal(orders.cancel(db, 1).ok, false);
  assert.equal(db.products[0].stock, 4);
});
