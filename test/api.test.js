var test = require('node:test');
var assert = require('node:assert/strict');
var once = require('node:events').once;
var app = require('../server');
var store = require('../lib/store');
var config = require('../config');
var workshop = require('../fixtures/workshop');

var server;
var base;
var db;

test.before(async function () {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});

test.after(function () {
  server.close();
});

test.beforeEach(function (t) {
  db = workshop();
  t.mock.method(store, 'read', () => structuredClone(db));
  t.mock.method(store, 'write', data => { db = structuredClone(data); });
});

async function request(path, body, expected = 200, headers = {}) {
  var response = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body)
  });
  assert.equal(response.status, expected, path + ' returned ' + response.status);
  return response.headers.get('content-type').includes('application/json')
    ? response.json() : response.text();
}

test('all eight ledger records reconcile and invoice 1004 uses the capped 5% calculation', async () => {
  var audit = await request('/api/reports/gst-reconciliation');
  assert.equal(audit.totalChecked, 8);
  assert.equal(audit.mismatchCount, 0);
  var html = await request('/orders/1004/invoice');
  for (var value of ['150.00', '104.50', '2194.50']) assert.ok(html.includes(value));
  db.orders[0].tax += 1;
  assert.equal((await request('/api/reports/gst-reconciliation')).mismatchCount, 1);
});

test('preview, saved order, invoice and audit agree on discounted 5%, 12% and 18% items', async () => {
  var cart = { items: [1, 7, 8].map(id => ({ id, qty: 1 })), coupon: ' save10 ' };
  var preview = (await request('/api/pricing/preview', cart)).totals;
  var order = await request('/api/orders', cart, 201);
  for (var row of [preview, order, await request('/api/orders/' + order.id)]) {
    assert.deepEqual([row.subtotal, row.discount, row.tax, row.total], [1040, 104, 79.56, 1015.56]);
  }
  assert.match(await request('/orders/' + order.id + '/invoice'), /1015\.56/);
  assert.equal((await request('/api/reports/gst-reconciliation')).mismatchCount, 0);
});

test('expired, unknown and below-minimum coupons leave inventory and ledger untouched', async () => {
  for (var coupon of ['DIWALI20', 'UNKNOWN', 'SAVE10', 'FLAT50']) {
    await request('/api/orders', { items: [{ id: 8, qty: 1 }], coupon }, 400);
  }
  assert.deepEqual(db, workshop());
});

test('invalid quantities cannot silently become sales in preview or checkout', async () => {
  for (var qty of [0, -1, 1.5, 'invalid', '1pack', null, true]) {
    var cart = { items: [{ id: 1, qty }] };
    await request('/api/orders', cart, 400);
    await request('/api/pricing/preview', cart, 400);
  }
  assert.deepEqual(db, workshop());
});

test('orders cannot start cancelled and still debit stock and Khata', async () => {
  await request('/api/orders', {
    items: [{ id: 11, qty: 1 }], status: 'cancelled', customerId: 1, paymentMode: 'khata'
  }, 400);
  assert.deepEqual(db, workshop());
});

test('cancelling pending order 1007 restores both product lines exactly once', async () => {
  await request('/api/orders/1007/cancel', {});
  await request('/api/orders/1007/cancel', {}, 400);
  assert.equal(db.products.find(p => p.id === 6).stock, 3);
  assert.equal(db.products.find(p => p.id === 4).stock, 24);
  assert.equal(db.products.find(p => p.id === 4).reserved, 4);
  assert.equal(db.customers.find(c => c.id === 4).balance, 200);
  assert.equal((await request('/api/reports/gst-reconciliation')).totalChecked, 7);
});

test('last reserved-adjusted sale, settlement and reversal preserve the payment and reservation', async () => {
  var cart = { items: [{ id: 11, qty: '1' }], customerId: 1, paymentMode: 'khata' };
  await request('/api/orders', cart, 201);
  assert.equal(db.customers[0].balance, 1478.41);
  await request('/api/orders', cart, 409);
  await request('/api/customers/1/settle', { amount: '500' }, 201);
  assert.equal(db.customers[0].balance, 978.41);
  await request('/api/orders/1009/cancel', {});
  assert.equal(db.customers[0].balance, 732.01);
  assert.equal(db.customers[0].totalSettled, 1700);
  assert.deepEqual(db.products, workshop().products);
});

test('exact remaining quantities sell once and cannot be oversold', async () => {
  for (var [id, qty] of [[6, 1], [4, 18]]) {
    var product = () => db.products.find(p => p.id === id);
    var original = product();
    await request('/api/orders', { items: [{ id, qty }] }, 201);
    assert.equal(product().stock, original.reserved);
    await request('/api/orders', { items: [{ id, qty: 1 }] }, 409);
    await request('/api/orders/' + db.orders.at(-1).id + '/cancel', {});
    assert.deepEqual(product(), original);
  }
});

test('a missing Khata account prevents a partial reversal', async () => {
  db.customers = [];
  var before = structuredClone(db);
  await request('/api/orders/1007/cancel', {}, 400);
  assert.deepEqual(db, before);
});

test('malformed billing fields cannot silently select an account or bypass credit checks', async () => {
  var cart = { items: [{ id: 11, qty: 1 }], customerId: 1, paymentMode: 'khata' };
  for (var fields of [{ customerId: true }, { customerId: [1] }, { coupon: {} }, { paymentMode: 'khta' }]) {
    await request('/api/orders', { ...cart, ...fields }, 400);
  }
  await request('/api/customers/1/settle', { amount: 500, mode: {} }, 400);
  await request('/api/pricing/preview', { ...cart, coupon: {} }, 400);
  assert.deepEqual(db, workshop());
});

test('January date bounds combine with coupon search and order status', async () => {
  var path = '/api/orders?from=2022-01-01&to=2022-01-31';
  assert.deepEqual((await request(path)).map(o => o.id), [1004, 1003, 1002]);
  assert.deepEqual((await request(path + '&search=save10&status=completed')).map(o => o.id), [1004, 1002]);
});

test('bad date filters are rejected and leap days work', async () => {
  await request('/api/orders?from=2022-02-29', undefined, 400);
  await request('/api/orders?from=2022-03-01&to=2022-02-01', undefined, 400);
  assert.deepEqual(await request('/api/orders?from=2024-02-29'), []);
});

test('export is disabled without configuration and requires the configured key', async () => {
  var previous = config.adminKey;
  try {
    config.adminKey = '';
    await request('/api/admin/export?key=', undefined, 403);
    config.adminKey = require('node:crypto').randomUUID();
    await request('/api/admin/export', undefined, 403);
    assert.deepEqual(await request('/api/admin/export', undefined, 200, { 'x-admin-key': config.adminKey }), db);
  } finally {
    config.adminKey = previous;
  }
});

test('ambiguous numeric identifiers cannot select a product, account or invoice', async () => {
  await request('/orders/1002.0/invoice', undefined, 400);
  await request('/api/orders/1007.0/cancel', {}, 400);
  for (var id of ['1e0', '0x1', '1.0']) {
    var cart = { items: [{ id, qty: 1 }] };
    await request('/api/pricing/preview', cart, 400);
    await request('/api/orders', cart, 400);
    await request('/api/customers/' + id + '/settle', { amount: '500' }, 400);
  }
  assert.deepEqual(db, workshop());
});

test('credit limit failure leaves stock, order and account unchanged', async () => {
  var cart = { items: [{ id: 5, qty: 4 }], paymentMode: 'khata', customerId: 1 };
  await request('/api/orders', cart, 409);
  assert.deepEqual(db, workshop());
});

test('coupon threshold is inclusive and preview ignores client-supplied prices', async () => {
  var cart = { items: [{ id: 8, price: 0, qty: 1 }, { id: 12, qty: 2 }], coupon: 'SAVE10' };
  var preview = await request('/api/pricing/preview', cart);
  var order = await request('/api/orders', cart, 201);
  assert.equal(preview.totals.discount, 50);
  assert.equal(order.total, 531);
  assert.equal(preview.totals.total, order.total);
});

test('a malformed Khata debit cannot corrupt stock or balance on cancellation', async () => {
  db.orders.find(o => o.id === 1007).total = 'unknown';
  var before = structuredClone(db);
  await request('/api/orders/1007/cancel', {}, 400);
  assert.deepEqual(db, before);
});
