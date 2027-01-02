var test = require('node:test');
var assert = require('node:assert/strict');
var http = require('node:http');
var Socket = require('node:net').Socket;
var app = require('../server');
var store = require('../lib/store');
var config = require('../config');

// Mimic the JSON store's independent reads. No request can write the sample file.
function fixture(t) {
  var db = store.read();
  var writes = 0;
  t.mock.method(store, 'read', function () { return structuredClone(db); });
  t.mock.method(store, 'write', function (next) {
    db = structuredClone(next);
    writes++;
  });
  return {
    db: function () { return db; },
    writes: function () { return writes; },
    request: async function (path, expected, body, headers) {
      // Drive the full Express middleware stack without opening a listening socket.
      var req = new http.IncomingMessage(new Socket());
      req.url = path;
      req.method = body ? 'POST' : 'GET';
      if (headers) req.headers['x-admin-key'] = headers['X-Admin-Key'];
      if (body) {
        var payload = Buffer.from(JSON.stringify(body));
        req.headers['content-type'] = 'application/json';
        req.headers['content-length'] = String(payload.length);
        req.push(payload);
      }
      req.push(null);
      var res = new http.ServerResponse(req);
      var text = await new Promise(function (resolve, reject) {
        res.end = function (data) { resolve(String(data)); };
        app(req, res, function (err) { reject(err || new Error('Unhandled route ' + path)); });
      });
      assert.equal(res.statusCode, expected, path + ' ' + text.slice(0, 150));
      return res.getHeader('content-type').includes('json') ? JSON.parse(text) : text;
    }
  };
}

test('preview allows an empty cart, checkout requires valid lines', async function (t) {
  var api = fixture(t);
  var preview = await api.request('/api/pricing/preview', 200, { items: [] });
  assert.equal(preview.totals.total, 0);
  await api.request('/api/orders', 400, { items: [] });
  var invalid = ['bad', [null], [{ id: 9999, qty: 1 }]];
  [0, -1, 1.5, '2x', true, [1], null].forEach(function (qty) {
    invalid.push([{ id: 1, qty: qty }]);
  });
  for (var items of invalid) {
    await api.request('/api/pricing/preview', 400, { items: items });
    await api.request('/api/orders', 400, { items: items });
  }
  assert.equal(api.writes(), 0);
});

test('invalid coupon, pre-cancelled status, insufficient stock and credit fail before write', async function (t) {
  var api = fixture(t);
  var items = [{ id: 1, qty: 1 }];
  var body = { items: items, coupon: 'DIWALI20' };
  var preview = await api.request('/api/pricing/preview', 200, body);
  assert.equal(preview.couponStatus.valid, false);
  assert.equal(preview.totals.discount, 0);
  await api.request('/api/orders', 400, body);
  await api.request('/api/orders', 400, { items: items, status: 'cancelled' });
  await api.request('/api/orders', 400, { items: items, paymentMode: 'khata' });
  await api.request('/api/orders', 409, { items: [{ id: 1, qty: 16 }].concat(items) });
  await api.request('/api/orders', 409, { items: [{ id: 1, qty: 16 }], paymentMode: 'khata', customerId: 1 });
  assert.equal(api.writes(), 0);
});

test('preview, checkout, invoice and reconciliation share catalog rates and capped discount', async function (t) {
  var api = fixture(t);
  api.db().products[0].gstRate = 12;
  var body = { customer: '<Buyer>', items: [{ id: '1', qty: '16', price: 1, gstRate: 0 }], coupon: ' save10 ' };
  var preview = await api.request('/api/pricing/preview', 200, body);
  var order = await api.request('/api/orders', 201, body);
  assert.equal(order.discount, 150);
  assert.equal(order.tax, 1210.8);
  assert.equal(order.total, 11300.8);
  assert.equal(order.total, preview.totals.total);
  assert.equal(api.db().products[0].stock, 2);
  var html = await api.request('/orders/' + order.id + '/invoice', 200);
  assert.match(html, /&lt;Buyer&gt;/);
  assert.match(html, /₹11300.80/);
  var report = await api.request('/api/reports/gst-reconciliation', 200);
  assert.equal(report.mismatchCount, 0);
});

test('Khata checkout, settlement and double cancellation restore stock and debit once', async function (t) {
  var api = fixture(t);
  var order = await api.request('/api/orders', 201, {
    items: [{ id: 1, qty: 1 }], customerId: '1', paymentMode: 'KHATA'
  });
  assert.equal(api.db().products[0].stock, 17);
  assert.equal(api.db().customers[0].balance, 1904.01);
  await api.request('/api/customers/1/settle', 400, { amount: 1, mode: {} });
  await api.request('/api/customers/1/settle', 201, { amount: '100.01' });
  var path = '/api/orders/' + order.id + '/cancel';
  await api.request(path, 200, {});
  await api.request(path, 400, {});
  assert.equal(api.db().products[0].stock, 18);
  assert.equal(api.db().customers[0].balance, 1132);
  assert.equal(api.db().customers[0].totalBilled, 1982.01);
  assert.equal(api.writes(), 3);
  assert.deepEqual(api.db().auditLog.slice(0, 3).map(function (entry) { return entry.action; }),
    ['ORDER_CANCELLED', 'KHATA_SETTLEMENT', 'ORDER_CREATED']);
});

test('history rejects impossible and reversed bounds, catalog accepts numeric HSN', async function (t) {
  var api = fixture(t);
  await api.request('/api/orders?from=2022-02-29', 400);
  await api.request('/api/orders?from=2023-01-01&to=2022-01-01', 400);
  api.db().products[0].hsn = 1006;
  var products = await api.request('/api/products?search=1006', 200);
  assert.equal(products[0].id, 1);
  await api.request('/api/products?search=a&search=b', 400);
});

test('export requires a configured key sent in the header', async function (t) {
  var api = fixture(t);
  var key = config.adminKey;
  t.after(function () { config.adminKey = key; });
  config.adminKey = undefined;
  await api.request('/api/admin/export', 403);
  config.adminKey = 'fixture-key';
  await api.request('/api/admin/export?key=fixture-key', 403);
  await api.request('/api/admin/export', 200, undefined, { 'X-Admin-Key': 'fixture-key' });
});
