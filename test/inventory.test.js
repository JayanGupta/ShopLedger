const test = require('node:test');
const assert = require('node:assert').strict;
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function makeProduct(stock, reserved) {
  return {
    id: 1,
    sku: 'TEST-001',
    name: 'Test product',
    hsn: '1006',
    price: 100,
    stock: stock,
    reserved: reserved
  };
}

// Match the stored line shape in routes/orders.js; deliberately no productId.
function makeLine(product, qty) {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    hsn: product.hsn,
    price: product.price,
    qty: qty
  };
}

for (const state of [{ stock: 1, reserved: 0 }, { stock: 4, reserved: 3 }]) {
  for (const qty of [1, 2, 0]) {
    const outcome = qty <= 1 ? 'accepts' : 'rejects';
    const prefix = qty === 0 ? 'CURRENT BEHAVIOUR: ' : 'REGRESSION: ';
    test(prefix + 'stock ' + state.stock + ' / reserved ' +
      state.reserved + ' ' + outcome + ' qty ' + qty, function () {
      const product = makeProduct(state.stock, state.reserved);
      const before = { ...product };

      assert.equal(inventory.getSellableStock(product), 1);
      assert.deepEqual(inventory.check([product], [makeLine(product, qty)]),
        qty <= 1 ? { ok: true } : {
          ok: false,
          msg: 'Test product is out of stock (1 sellable available)'
        });
      assert.deepEqual(product, before, 'Checking stock does not mutate it');
    });
  }
}

test('REGRESSION: pending cancellation restores stock and preserves reservations once', function (t) {
  const product = makeProduct(8, 3);
  const items = [makeLine(product, 2)];
  const db = { products: [product], orders: [] };
  const states = {
    beforeOrder: { stock: product.stock, reserved: product.reserved }
  };

  assert.deepEqual(inventory.check(db.products, items), { ok: true });
  inventory.reserve(db.products, items);
  states.afterReserve = { stock: product.stock, reserved: product.reserved };

  // Construct the pending order in memory; do not import routes or persistence.
  const order = {
    id: 1001,
    date: '01/12/2026',
    customer: 'Walk-in',
    customerId: null,
    paymentMode: 'cash',
    status: 'pending',
    items: items,
    coupon: '',
    subtotal: 200,
    discount: 0,
    tax: 10,
    total: 210
  };
  db.orders.push(order);

  const result = orders.cancel(db, order.id, 'Characterization test');
  states.afterCancel = { stock: product.stock, reserved: product.reserved };

  assert.equal(result.ok, true);
  assert.strictEqual(result.order, order);
  assert.equal(order.status, 'cancelled');
  assert.equal(order.cancelReason, 'Characterization test');
  assert.deepEqual(order.items, [makeLine(product, 2)]);
  assert.deepEqual(states, {
    beforeOrder: { stock: 8, reserved: 3 },
    afterReserve: { stock: 6, reserved: 3 },
    afterCancel: { stock: 8, reserved: 3 }
  });
  const repeated = orders.cancel(db, order.id, 'Repeated cancellation');
  assert.equal(repeated.ok, false);
  assert.deepEqual({ stock: product.stock, reserved: product.reserved },
    states.afterCancel, 'Repeated cancellation does not restore stock twice');
  t.diagnostic('stock/reserved: before order 8/3; after reserve 6/3; after cancel 8/3');
});
