var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('node:fs');
var os = require('node:os');
var path = require('node:path');

var sourceDb = path.join(__dirname, '..', 'data', 'db.json');
var tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-test-'));
var testDb = path.join(tempDir, 'db.json');
process.env.DB_FILE = testDb;
delete process.env.ADMIN_KEY;

var app = require('../server');
var store = require('../lib/store');
var orders = require('../lib/orders');
var inventory = require('../lib/inventory');
var pricing = require('../lib/pricing');
var invoice = require('../lib/invoice');
var reports = require('../lib/reports');

function resetDb() {
  fs.copyFileSync(sourceDb, testDb);
}

function request(method, url, body) {
  var parsedUrl = new URL(url, 'http://localhost');
  var match = null;
  var handler = null;
  function findRoute(stack, prefix) {
    return stack.some(function (layer) {
      if (layer.route) {
        var route = layer.route;
        if (!route.methods[method.toLowerCase()]) return false;
        var names = [];
        var pattern = (prefix || '') + route.path.replace(/:[^/]+/g, function (part) {
          names.push(part.slice(1));
          return '([^/]+)';
        });
        var routeMatch = parsedUrl.pathname.match(new RegExp('^' + pattern + '$'));
        if (!routeMatch) return false;
        match = {};
        names.forEach(function (name, index) { match[name] = routeMatch[index + 1]; });
        handler = route.stack[route.stack.length - 1].handle;
        return true;
      }
      if (layer.handle && layer.handle.stack) {
        var mount = layer.regexp.toString();
        var mountedPrefix = mount.indexOf('\\/api') !== -1 ? '/api' : '';
        if (findRoute(layer.handle.stack, mountedPrefix)) return true;
      }
      return false;
    });
  }
  findRoute(app._router.stack, '');
  assert.ok(handler, 'route exists: ' + method + ' ' + parsedUrl.pathname);
  var result = { status: 200, data: null, text: '' };
  var res = {
    status: function (code) { result.status = code; return this; },
    json: function (data) { result.data = data; result.text = JSON.stringify(data); return this; },
    send: function (data) { result.data = data; result.text = String(data); return this; },
    sendStatus: function (code) { result.status = code; return this; }
  };
  handler({ body: body || {}, params: match, query: Object.fromEntries(parsedUrl.searchParams) }, res);
  return Promise.resolve(result);
}

test.beforeEach(function () {
  resetDb();
});

test.after(function () {
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('orders reject non-positive, fractional, and non-number quantities without changing data', async function () {
  var invalid = [0, -1, 1.5, 'invalid', '1'];
  for (var i = 0; i < invalid.length; i++) {
    resetDb();
    var before = fs.readFileSync(testDb, 'utf8');
    var response = await request('POST', '/api/orders', { items: [{ id: 2, qty: invalid[i] }] });
    assert.equal(response.status, 400);
    assert.equal(fs.readFileSync(testDb, 'utf8'), before);
  }
  resetDb();
  var response = await request('POST', '/api/orders', { items: [{ id: 6, qty: 1 }] });
  assert.equal(response.status, 201);
  assert.equal(store.read().products.find(function (p) { return p.id === 6; }).stock, 0);
  resetDb();
  response = await request('POST', '/api/orders', { items: [{ id: 2, qty: 3 }] });
  assert.equal(response.status, 201);
  assert.equal(store.read().products.find(function (p) { return p.id === 2; }).stock, 25);
});

test('orders filter and sort calendar dates newest first with id tie break', function () {
  var db = store.read();
  assert.equal(orders.list(db)[0].id, 1008);
  assert.deepEqual(orders.list(db, { from: '2022-01-01', to: '2022-01-31' }).map(function (o) { return o.id; }), [1004, 1003, 1002]);
});

test('settlement string amounts add numerically and invalid amounts do not save', async function () {
  resetDb();
  var response = await request('POST', '/api/customers/1/settle', { amount: '500' });
  assert.equal(response.status, 201);
  assert.equal(response.data.customer.totalSettled, 1700);
  assert.equal(response.data.customer.balance, 732.01);
  for (var amount of ['abc', 'Infinity', Infinity, 0, -1, null, true, {}]) {
    resetDb();
    var before = fs.readFileSync(testDb, 'utf8');
    var invalidResponse = await request('POST', '/api/customers/1/settle', { amount: amount });
    assert.equal(invalidResponse.status, 400);
    assert.equal(fs.readFileSync(testDb, 'utf8'), before);
  }
});

test('inventory permits exact sellable quantity, rejects combined oversell, and cancellation restores physical stock once', async function () {
  resetDb();
  var db = store.read();
  assert.equal(inventory.check(db.products, [{ id: 6, qty: 1 }]).ok, true);
  assert.equal(inventory.check(db.products, [{ id: 11, qty: 1 }]).ok, true);
  assert.equal(inventory.check(db.products, [{ id: 1, qty: 12 }, { id: 1, qty: 5 }]).ok, false);
  var oversell = await request('POST', '/api/orders', { items: [{ id: 1, qty: 12 }, { id: 1, qty: 5 }] });
  assert.equal(oversell.status, 409);
  assert.equal(store.read().products.find(function (p) { return p.id === 1; }).stock, 18);
  var first = await request('POST', '/api/orders/1007/cancel', {});
  assert.equal(first.status, 200);
  db = store.read();
  assert.equal(db.products.find(function (p) { return p.id === 6; }).stock, 3);
  assert.equal(db.products.find(function (p) { return p.id === 4; }).stock, 24);
  assert.equal(db.products.find(function (p) { return p.id === 4; }).reserved, 4);
  var second = await request('POST', '/api/orders/1007/cancel', {});
  assert.equal(second.status, 400);
  assert.equal(store.read().products.find(function (p) { return p.id === 6; }).stock, 3);
});

test('invoices reuse pricing totals and reconcile all saved orders', function () {
  var db = store.read();
  var audit = reports.getGstReconciliation(db);
  assert.equal(audit.totalChecked, 8);
  assert.equal(audit.mismatchCount, 0);
  db.orders.forEach(function (order) {
    var expected = pricing.computeTotals(order.items, order.coupon);
    var actual = invoice.computeInvoiceFigures(order);
    assert.equal(actual.total, order.total);
    assert.equal(actual.tax, expected.tax);
  });
  var printed = invoice.render(db.orders.find(function (order) { return order.id === 1003; }));
  assert.ok(printed.indexOf('Coupon Discount') < printed.indexOf('CGST + SGST'));
});

test('order field validation rejects invalid modes, statuses, types, and unknown customers', async function () {
  var cases = [
    { paymentMode: 'card' }, { paymentMode: 4 }, { status: 'cancelled' }, { status: false },
    { customerId: 99999 }, { customerId: 'bad' }, { customer: 12 }, { coupon: {} }, { items: 'bad' }
  ];
  for (var i = 0; i < cases.length; i++) {
    resetDb();
    var payload = Object.assign({ items: [{ id: 2, qty: 1 }] }, cases[i]);
    var before = fs.readFileSync(testDb, 'utf8');
    var response = await request('POST', '/api/orders', payload);
    assert.equal(response.status, 400);
    assert.equal(fs.readFileSync(testDb, 'utf8'), before);
  }
});

test('admin export is disabled when ADMIN_KEY is unset', async function () {
  var response = await request('GET', '/api/admin/export');
  assert.equal(response.status, 403);
  response = await request('GET', '/api/admin/export?key=shopledger-admin-2021');
  assert.equal(response.status, 403);
});

test('store reads DB_FILE and writes via same-folder temporary replacement', function () {
  resetDb();
  var db = store.read();
  db.auditLog.unshift({ action: 'TEST' });
  store.write(db);
  assert.equal(JSON.parse(fs.readFileSync(testDb, 'utf8')).auditLog[0].action, 'TEST');
  assert.deepEqual(fs.readdirSync(tempDir), ['db.json']);
});

test('line discounts add up exactly to the cart discount', function () {
  var totals = pricing.computeTotals([
    { id: 1, name: 'A', price: 100, qty: 1, hsn: '1006' },
    { id: 2, name: 'B', price: 100, qty: 1, hsn: '1006' },
    { id: 3, name: 'C', price: 100, qty: 1, hsn: '1006' }
  ], 'FLAT50');
  assert.equal(totals.lines.reduce(function (sum, line) { return sum + line.discount; }, 0), totals.discount);
});

test('browser rendering escapes dynamic text before inserting HTML', function () {
  var source = fs.readFileSync(path.join(__dirname, '..', 'public/js/app.js'), 'utf8');
  assert.match(source, /function escHtml\(/);
  assert.match(source, /escHtml\(p\.name\)/);
  assert.match(source, /escHtml\(o\.customer/);
  assert.match(source, /escHtml\(s\.note/);
});

test('four screen markup and main API responses are available', async function () {
  var page = fs.readFileSync(path.join(__dirname, '..', 'public/index.html'), 'utf8');
  ['view-new', 'view-orders', 'view-khata', 'view-audit'].forEach(function (screen) {
    assert.match(page, new RegExp('id="' + screen + '"'));
  });
  var productResponse = await request('GET', '/api/products');
  var orderResponse = await request('GET', '/api/orders');
  var customerResponse = await request('GET', '/api/customers');
  var dashboardResponse = await request('GET', '/api/reports/dashboard');
  var auditResponse = await request('GET', '/api/reports/gst-reconciliation');
  var invoiceResponse = await request('GET', '/orders/1002/invoice');
  assert.equal(productResponse.status, 200);
  assert.equal(orderResponse.status, 200);
  assert.equal(customerResponse.status, 200);
  assert.equal(dashboardResponse.status, 200);
  assert.equal(auditResponse.status, 200);
  assert.match(invoiceResponse.text, /Tax Invoice #1002/);
});
