const test = require('node:test');
const assert = require('node:assert');

const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(id, stock, reserved) {
  return {
    id,
    sku: 'SKU-' + id,
    name: 'Test Product ' + id,
    hsn: '1006',
    price: 100,
    stock,
    reserved,
  };
}

function orderItem(p, qty) {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    hsn: p.hsn,
    price: p.price,
    qty,
  };
}

test('CURRENT BEHAVIOUR: inventory.check permits the sellable quantity and rejects larger quantities', () => {
  const oneAvailable = product(1, 1, 0);

  assert.strictEqual(inventory.check([oneAvailable], [orderItem(oneAvailable, 1)]).ok, true);
  assert.strictEqual(inventory.check([oneAvailable], [orderItem(oneAvailable, 2)]).ok, false);
  assert.strictEqual(inventory.check([oneAvailable], [orderItem(oneAvailable, 0)]).ok, true);
});

test('CURRENT BEHAVIOUR: reserved stock permits exactly one remaining sellable unit', () => {
  const oneSellable = product(2, 4, 3);

  assert.strictEqual(inventory.getSellableStock(oneSellable), 1);
  assert.strictEqual(inventory.check([oneSellable], [orderItem(oneSellable, 1)]).ok, true);
  assert.strictEqual(inventory.check([oneSellable], [orderItem(oneSellable, 2)]).ok, false);
  assert.strictEqual(inventory.check([oneSellable], [orderItem(oneSellable, 0)]).ok, true);
});

test('CURRENT BEHAVIOUR: cancelling a reserved order restores stock without changing reserved units', () => {
  const p = product(3, 4, 3);
  const item = orderItem(p, 1);
  const db = {
    products: [p],
    orders: [{
      id: 1009,
      status: 'pending',
      items: [item],
      paymentMode: 'cash',
      customerId: null,
      total: 100,
    }],
  };

  const before = { stock: p.stock, reserved: p.reserved };
  inventory.reserve(db.products, db.orders[0].items);
  const afterReserve = { stock: p.stock, reserved: p.reserved };
  const result = orders.cancel(db, 1009, 'Characterization cancellation');
  const afterCancel = { stock: p.stock, reserved: p.reserved };
  const secondCancel = orders.cancel(db, 1009, 'Second cancellation');

  assert.deepStrictEqual(before, { stock: 4, reserved: 3 });
  assert.deepStrictEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.strictEqual(result.ok, true);
  assert.strictEqual(result.order.status, 'cancelled');
  assert.deepStrictEqual(afterCancel, { stock: 4, reserved: 3 });
  assert.strictEqual(secondCancel.ok, false);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, afterCancel);
});

test('Inventory permits exactly the sellable quantity and cancellation restores stock once', () => {
  const oneAvailable = product(4, 1, 0);
  assert.strictEqual(inventory.check([oneAvailable], [orderItem(oneAvailable, 1)]).ok, true);
  assert.strictEqual(inventory.check([oneAvailable], [orderItem(oneAvailable, 2)]).ok, false);

  const p = product(5, 4, 3);
  const item = orderItem(p, 1);
  const db = {
    products: [p],
    orders: [{
      id: 1010,
      status: 'pending',
      items: [item],
      paymentMode: 'cash',
      customerId: null,
      total: 100,
    }],
  };

  inventory.reserve(db.products, db.orders[0].items);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });

  const result = orders.cancel(db, 1010, 'Correctness cancellation');
  assert.strictEqual(result.ok, true);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });

  const secondCancel = orders.cancel(db, 1010, 'Second cancellation');
  assert.strictEqual(secondCancel.ok, false);
  assert.deepStrictEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});
