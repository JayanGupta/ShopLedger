var assert = require('assert');
var fs = require('fs');
var path = require('path');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

var source = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));

function productBySku(db, sku) {
  return db.products.filter(function (product) { return product.sku === sku; })[0];
}

var stockDb = JSON.parse(JSON.stringify(source));
var ghee = productBySku(stockDb, 'DRY-001');
assert.strictEqual(inventory.getSellableStock(ghee), 1);
assert.strictEqual(inventory.check(stockDb.products, [{ id: ghee.id, qty: 1 }]).ok, true, 'last sellable unit is allowed');
inventory.reserve(stockDb.products, [{ id: ghee.id, qty: 1 }]);
assert.strictEqual(ghee.stock, 0);
assert.strictEqual(inventory.getSellableStock(ghee), 0);

var chilli = productBySku(stockDb, 'SPC-001');
assert.strictEqual(chilli.stock, 4);
assert.strictEqual(chilli.reserved, 3);
assert.strictEqual(inventory.getSellableStock(chilli), 1);
assert.strictEqual(inventory.check(stockDb.products, [{ id: chilli.id, qty: 1 }]).ok, true, 'reserved stock does not block remaining sellable unit');
inventory.reserve(stockDb.products, [{ id: chilli.id, qty: 1 }]);
assert.strictEqual(chilli.stock, 3);
assert.strictEqual(chilli.reserved, 3);
assert.strictEqual(inventory.getSellableStock(chilli), 0);
assert.strictEqual(inventory.check(stockDb.products, [{ id: chilli.id, qty: 1 }]).ok, false, 'cannot sell beyond sellable stock');

var cancelDb = JSON.parse(JSON.stringify(source));
var order = orders.get(cancelDb, 1007);
var originalItems = JSON.parse(JSON.stringify(order.items));
var before = {};
originalItems.forEach(function (item) {
  var product = inventory.find(cancelDb.products, item.id);
  before[item.id] = { stock: product.stock, reserved: product.reserved || 0 };
});

var cancelled = orders.cancel(cancelDb, order.id, 'Regression test');
assert.strictEqual(cancelled.ok, true);
assert.strictEqual(cancelled.order.status, 'cancelled');
originalItems.forEach(function (item) {
  var product = inventory.find(cancelDb.products, item.id);
  assert.strictEqual(product.stock, before[item.id].stock + Number(item.qty), 'restores physical stock for product ' + item.id);
  assert.strictEqual(product.reserved || 0, before[item.id].reserved, 'leaves unrelated reservations intact');
});

var afterFirstCancel = JSON.stringify(cancelDb.products);
var repeated = orders.cancel(cancelDb, order.id, 'Repeated request');
assert.strictEqual(repeated.ok, false);
assert.strictEqual(order.status, 'cancelled');
assert.strictEqual(JSON.stringify(cancelDb.products), afterFirstCancel, 'second cancellation does not restore stock twice');

var invalidDb = JSON.parse(JSON.stringify(source));
var invalidOrder = orders.get(invalidDb, 1007);
invalidOrder.items[0].id = -1;
var beforeInvalid = JSON.stringify(invalidDb.products);
var invalidCancel = orders.cancel(invalidDb, invalidOrder.id);
assert.strictEqual(invalidCancel.ok, false, 'invalid stock restoration aborts cancellation');
assert.strictEqual(invalidOrder.status, 'pending', 'failed cancellation preserves status');
assert.strictEqual(JSON.stringify(invalidDb.products), beforeInvalid, 'failed cancellation does not partially mutate stock');

console.log('Inventory and cancellation regression tests passed.');
