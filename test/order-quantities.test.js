var test = require('node:test');
var assert = require('node:assert').strict;
var app = require('../server');
var store = require('../lib/store');

async function checkout(t) {
  var db = {
    products: [{ id: 1, name: 'Rice', stock: 10, price: 100, hsn: '1006' }],
    customers: [{ id: 1, name: 'Customer', totalBilled: 0 }],
    orders: [],
    nextOrderId: 1
  };
  t.mock.method(store, 'read', function () { return db; });
  var write = t.mock.method(store, 'write', function () {});
  var server = app.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  t.after(function () { server.close(); });

  async function submit(items) {
    var response = await fetch('http://127.0.0.1:' + server.address().port + '/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, paymentMode: 'khata', customerId: 1 })
    });
    await response.text();
    return response.status;
  }

  return { db, write, submit };
}

test('invalid second line rejects the whole order before any side effects', async function (t) {
  var api = await checkout(t);
  var before = structuredClone(api.db);
  for (var qty of [0, -1, 1.5, 'invalid', '2x', '1.5', null, true, [2], undefined]) {
    var status = await api.submit([{ id: 1, qty: 1 }, { id: 1, qty }]);
    assert.equal(status, 400, 'qty = ' + JSON.stringify(qty));
    assert.deepEqual(api.db, before);
    assert.equal(api.write.mock.callCount(), 0);
  }
});

test('whole quantities are saved and deducted exactly', async function (t) {
  var api = await checkout(t);
  for (var qty of [2, '3']) {
    assert.equal(await api.submit([{ id: 1, qty }]), 201);
  }
  assert.deepEqual(api.db.orders.map(function (order) { return order.items[0].qty; }), [2, 3]);
  assert.equal(api.db.products[0].stock, 5);
  assert.equal(api.write.mock.callCount(), 2);
});
