const test = require('node:test');
const assert = require('node:assert').strict;
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'RICE-7', name: 'Rice', hsn: '1006', price: 50, stock, reserved };
}

function lineItem({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

for (const [name, stock, reserved, qty, ok] of [
  ['accepts the last sellable unit', 1, 0, 1, true],
  ['rejects two when one is sellable', 1, 0, 2, false],
  ['accepts zero when one is sellable', 1, 0, 0, true],
  ['accepts one with four in stock and three reserved', 4, 3, 1, true],
]) {
  test('CURRENT BEHAVIOUR: ' + name, () => {
    const rice = product(stock, reserved);
    assert.equal(inventory.getSellableStock(rice), 1);
    const result = inventory.check([rice], [lineItem(rice, qty)]);
    assert.deepEqual(result, ok ? { ok: true } : {
      ok: false,
      msg: 'Rice is out of stock (1 sellable available)',
    });
  });
}

test('cancelling a pending order restores physical stock and preserves reservations', () => {
  const rice = product(8, 3);
  const items = [lineItem(rice, 2)];
  const db = { products: [rice], orders: [] };
  function quantities() {
    const { stock, reserved } = db.products[0];
    return { stock, reserved };
  }

  const beforeOrder = quantities();
  inventory.reserve(db.products, items);
  const afterReserve = quantities();
  db.orders.push({ id: 101, status: 'pending', paymentMode: 'cash', items });
  const result = orders.cancel(db, 101, 'Cancelled by cashier');
  const afterCancel = quantities();

  assert.equal(result.ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual({ beforeOrder, afterReserve, afterCancel }, {
    beforeOrder: { stock: 8, reserved: 3 },
    afterReserve: { stock: 6, reserved: 3 },
    afterCancel: { stock: 8, reserved: 3 },
  });
});

test('exact sellable quantity can be sold across lines and restored only once', () => {
  const rice = product(5, 2);
  const items = [lineItem(rice, 1), lineItem(rice, 2)];
  const order = { id: 102, status: 'pending', paymentMode: 'cash', items };
  const db = { products: [rice], orders: [order] };
  assert.equal(inventory.check(db.products, [lineItem(rice, 3)]).ok, true);
  assert.equal(inventory.check(db.products, [...items, lineItem(rice, 1)]).ok, false);
  assert.equal(inventory.check(db.products, items).ok, true);
  inventory.reserve(db.products, items);
  assert.equal(rice.stock, 2);
  assert.equal(orders.cancel(db, order.id).ok, true);
  assert.equal(rice.stock, 5);
  assert.equal(orders.cancel(db, order.id).ok, false);
  assert.equal(rice.stock, 5);
  assert.equal(rice.reserved, 2);
});
