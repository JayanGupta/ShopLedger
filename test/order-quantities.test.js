var test = require('node:test');
var assert = require('node:assert/strict');
var app = require('../server');
var store = require('../lib/store');

async function checkout(t) {
  var db = {
    nextOrderId: 1, orders: [], auditLog: [],
    products: [{ id: 1, price: 100, stock: 10, reserved: 2, hsn: '1006' }],
    customers: [{ id: 1, name: 'Test customer', totalBilled: 0 }]
  };
  t.mock.method(store, 'read', function () { return db; });
  var write = t.mock.method(store, 'write', function () {});
  var server = app.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  t.after(function () { server.close(); });

  function post(items) {
    return fetch('http://127.0.0.1:' + server.address().port + '/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentMode: 'khata', customerId: 1, items: items })
    });
  }
  return { db: db, post: post, write: write };
}

test('invalid quantities return 400 without billing, deducting stock or saving orders', async function (t) {
  var shop = await checkout(t);
  var before = structuredClone(shop.db);
  var invalid = [0, -1, 1.5, 'invalid', '2abc', '1.5', '', ' ', null, undefined, true, [2], 1e20];
  for (var qty of invalid) {
    var response = await shop.post([{ id: 1, qty: 1 }, { id: 1, qty: qty }]);
    assert.equal(response.status, 400, 'quantity: ' + JSON.stringify(qty));
    assert.deepEqual(shop.db, before);
    assert.equal(shop.write.mock.callCount(), 0);
  }
});

test('positive integers and whole-number strings deduct exactly the requested stock', async function (t) {
  var shop = await checkout(t);
  var response = await shop.post([{ id: 1, qty: 2 }, { id: 1, qty: '3' }]);
  assert.equal(response.status, 201);
  var order = await response.json();
  assert.deepEqual(order.items.map(item => item.qty), [2, 3]);
  assert.equal(shop.db.products[0].stock, 5);
  assert.equal(shop.db.products[0].reserved, 2);
  assert.equal(shop.db.customers[0].totalBilled, 525);
  assert.equal(shop.db.orders.length, 1);
  assert.equal(shop.write.mock.callCount(), 1);
});
