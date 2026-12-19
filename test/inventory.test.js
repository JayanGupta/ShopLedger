var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function product(stock, reserved) {
  return { id: 7, sku: 'TEA', name: 'Tea', hsn: '0902', price: 80, stock, reserved };
}

function line(p, qty) {
  return { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty };
}

test('Allow the last unit', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
});

test('CURRENT BEHAVIOUR: two requested with one left', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('CURRENT BEHAVIOUR: zero quantity', function () {
  var p = product(1, 0);
  assert.equal(inventory.check([p], [line(p, 0)]).ok, true);
});

test('Allow only one with four stocked and three reserved', function () {
  var p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(inventory.check([p], [line(p, 1)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 2)]).ok, false);
});

test('Pending cancellation restores physical stock', function () {
  var p = product(6, 3);
  var items = [line(p, 2)];
  var db = { products: [p], orders: [] };
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
  db.orders.push({ id: 42, status: 'pending', items });
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});

test('Sell exactly the available quantity across lines and never more', function () {
  var p = product(5, 2);
  assert.equal(inventory.check([p], [line(p, 2), line(p, 2)]).ok, false);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 2)]).ok, true);
  assert.equal(inventory.check([p], [line(p, 3)]).ok, true);
});

test('Cancel restores every line exactly once', function () {
  var p = product(5, 2);
  var items = [line(p, 1), line(p, 2)];
  var db = { products: [p], orders: [{ id: 42, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.equal(inventory.check(db.products, [line(p, 1)]).ok, false);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.deepEqual([p.stock, p.reserved], [5, 2]);
  assert.equal(orders.cancel(db, 42).ok, false);
  assert.deepEqual([p.stock, p.reserved], [5, 2]);
});

test('Reject two single-unit lines with one sellable unit', function () {
  var p = product(4, 3);
  assert.equal(inventory.check([p], [line(p, 1), line(p, 1)]).ok, false);
});

test('Cancelling the last unit preserves three wholesale reservations', function () {
  var p = product(4, 3);
  var items = [line(p, 1)];
  var db = { products: [p], orders: [{ id: 42, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.deepEqual([p.stock, p.reserved], [3, 3]);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.deepEqual([p.stock, p.reserved], [4, 3]);
});

test('Second cancellation returns an error without restoring stock again', function () {
  var p = product(6, 3);
  var items = [line(p, 2)];
  var db = { products: [p], orders: [{ id: 42, status: 'pending', items }] };
  inventory.reserve(db.products, items);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(p.stock, 6);
  var retry = orders.cancel(db, 42);
  assert.equal(retry.ok, false);
  assert.match(retry.error, /already cancelled/i);
  assert.deepEqual([p.stock, p.reserved], [6, 3]);
});

test('Khata cancellation reverses the customer bill exactly once', function () {
  var p = product(6, 3);
  var customer = { id: 1, openingBalance: 50, totalBilled: 560, totalSettled: 100, balance: 510 };
  var order = {
    id: 42, status: 'completed', paymentMode: 'khata', customerId: 1,
    items: [line(p, 2)], total: 160
  };
  var db = { products: [p], orders: [order], customers: [customer] };
  inventory.reserve(db.products, order.items);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(customer.totalBilled, 400);
  assert.equal(customer.balance, 350);
  assert.equal(customer.totalSettled, 100);
  var afterCancel = { ...customer };
  assert.equal(orders.cancel(db, 42).ok, false);
  assert.deepEqual(db.customers[0], afterCancel);
});
