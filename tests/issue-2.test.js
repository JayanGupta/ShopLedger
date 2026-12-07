var assert = require('assert');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

var product = { id: 1, name: 'Last unit', stock: 1 };
assert.deepStrictEqual(inventory.check([product], [{ id: 1, qty: 1 }]), { ok: true });
assert.strictEqual(inventory.check([product], [{ id: 1, qty: 2 }]).ok, false);

var db = {
  nextOrderId: 1001,
  products: [{ id: 1, stock: 0 }],
  orders: []
};
var order = orders.add(db, {
  items: [{ id: 1, qty: 1 }],
  total: 10
});

var cancelled = orders.cancel(db, order.id, 'test cancellation');
assert.strictEqual(cancelled.ok, true);
assert.strictEqual(db.products[0].stock, 1);

var cancelledAgain = orders.cancel(db, order.id, 'repeat cancellation');
assert.strictEqual(cancelledAgain.ok, false);
assert.strictEqual(db.products[0].stock, 1);

var multiProductDb = {
  nextOrderId: 1002,
  products: [
    { id: 1, stock: 5 },
    { id: 2, stock: 8 }
  ],
  orders: []
};
var multiProductOrder = orders.add(multiProductDb, {
  items: [
    { id: 1, qty: 2 },
    { id: 2, qty: 3 }
  ],
  total: 35
});

var multiProductCancelled = orders.cancel(multiProductDb, multiProductOrder.id, 'test multi-product cancellation');
assert.strictEqual(multiProductCancelled.ok, true);
assert.strictEqual(multiProductDb.products[0].stock, 7);
assert.strictEqual(multiProductDb.products[1].stock, 11);

var multiProductCancelledAgain = orders.cancel(multiProductDb, multiProductOrder.id, 'repeat multi-product cancellation');
assert.strictEqual(multiProductCancelledAgain.ok, false);
assert.strictEqual(multiProductDb.products[0].stock, 7);
assert.strictEqual(multiProductDb.products[1].stock, 11);

console.log('Issue #2 inventory and cancellation tests passed');
