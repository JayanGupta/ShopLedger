var assert = require('node:assert/strict');
var once = require('node:events').once;
var fs = require('node:fs');
var path = require('node:path');
var test = require('node:test');
var app = require('../server');
var inventory = require('../lib/inventory');
var store = require('../lib/store');

async function startApi(t) {
  var db = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8'));
  t.mock.method(store, 'read', function () { return structuredClone(db); });
  t.mock.method(store, 'write', function (updated) { db = structuredClone(updated); });

  var server = app.listen(0, '127.0.0.1');
  t.after(function () { return new Promise(function (resolve) { server.close(resolve); }); });
  await once(server, 'listening');
  var base = 'http://127.0.0.1:' + server.address().port;

  return async function (route, payload) {
    var options = payload === undefined ? undefined : {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    };
    var response = await fetch(base + '/api' + route, options);
    return { status: response.status, body: await response.json() };
  };
}

async function stockBySku(request, sku) {
  var result = await request('/products');
  assert.equal(result.status, 200);
  var product = result.body.find(function (row) { return row.sku === sku; });
  assert.ok(product, sku + ' exists in the catalog');
  return [product.stock, product.reserved, product.sellable];
}

test('sellable stock excludes wholesale holds and floors at zero', function () {
  assert.equal(inventory.getSellableStock({ stock: '4', reserved: '3' }), 1);
  assert.equal(inventory.getSellableStock({ stock: 1 }), 1);
  assert.equal(inventory.getSellableStock({ stock: 2, reserved: 3 }), 0);
});

test('checkout rejects orders above sellable stock without changing stock', async function (t) {
  var request = await startApi(t);
  var result = await request('/orders', { items: [{ id: 11, qty: 2 }] });
  assert.equal(result.status, 409, JSON.stringify(result.body));
  assert.match(result.body.error, /1 sellable available/);
  assert.deepEqual(await stockBySku(request, 'SPC-001'), [4, 3, 1]);
});

test('cancellation keeps the completed, already-cancelled, and unknown order contracts', async function (t) {
  var request = await startApi(t);
  var completed = await request('/orders/1008');
  assert.equal(completed.body.status, 'completed');
  var result = await request('/orders/1008/cancel', { reason: 'Test cancellation' });
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(result.body.status, 'cancelled');
  assert.equal(result.body.cancelReason, 'Test cancellation');
  assert.deepEqual(await request('/orders/1008/cancel', {}), {
    status: 400, body: { error: 'Order #1008 is already cancelled' }
  });
  assert.deepEqual(await request('/orders/99999/cancel', {}), {
    status: 400, body: { error: 'Order not found' }
  });
});

test('DRY-001 sells its final unit from physical 1 and reserved 0', async function (t) {
  var request = await startApi(t);
  assert.deepEqual(await stockBySku(request, 'DRY-001'), [1, 0, 1]);
  var result = await request('/orders', { items: [{ id: 6, qty: 1 }] });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  assert.deepEqual(await stockBySku(request, 'DRY-001'), [0, 0, 0]);
});

test('SPC-001 sells its final sellable unit while retaining three wholesale holds', async function (t) {
  var request = await startApi(t);
  assert.deepEqual(await stockBySku(request, 'SPC-001'), [4, 3, 1]);
  var result = await request('/orders', { items: [{ id: 11, qty: 1 }] });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  assert.deepEqual(await stockBySku(request, 'SPC-001'), [3, 3, 0]);
});

test('rejects duplicate cart lines whose combined quantity exceeds sellable stock', async function (t) {
  var request = await startApi(t);
  var result = await request('/orders', { items: [{ id: 4, qty: 10 }, { id: '4', qty: 9 }] });
  assert.equal(result.status, 409, JSON.stringify(result.body));
  assert.match(result.body.error, /18 sellable available/);
  assert.deepEqual(await stockBySku(request, 'OIL-001'), [22, 4, 18]);
});

test('allows duplicate cart lines that sum to the available quantity and restores both on cancellation', async function (t) {
  var request = await startApi(t);
  var result = await request('/orders', { items: [{ id: 4, qty: 9 }, { id: 4, qty: 9 }] });
  assert.equal(result.status, 201, JSON.stringify(result.body));
  assert.deepEqual(await stockBySku(request, 'OIL-001'), [4, 4, 0]);
  var cancelled = await request('/orders/' + result.body.id + '/cancel', {});
  assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body));
  assert.deepEqual(await stockBySku(request, 'OIL-001'), [22, 4, 18]);
});

test('cancelling pending order 1007 restores two ghee and two oil units only once', async function (t) {
  var request = await startApi(t);
  var pending = await request('/orders/1007');
  assert.equal(pending.body.status, 'pending');
  assert.deepEqual(await stockBySku(request, 'DRY-001'), [1, 0, 1]);
  assert.deepEqual(await stockBySku(request, 'OIL-001'), [22, 4, 18]);

  var result = await request('/orders/1007/cancel', {});
  assert.equal(result.status, 200, JSON.stringify(result.body));
  assert.equal(result.body.status, 'cancelled');
  var repeated = await request('/orders/1007/cancel', {});
  assert.equal(repeated.status, 400, JSON.stringify(repeated.body));
  assert.deepEqual(await stockBySku(request, 'DRY-001'), [3, 0, 3]);
  assert.deepEqual(await stockBySku(request, 'OIL-001'), [24, 4, 20]);
});
