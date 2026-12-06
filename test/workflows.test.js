const { after, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');

// Node runs each test file in a separate process. Select the disposable
// store before loading Express so all four routers use the real file store.
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-test-'));
const database = path.join(directory, 'db.json');
process.env.SHOPLEDGER_DB_FILE = database;
delete process.env.SHOPLEDGER_ADMIN_KEY;
const app = require('../server');
const config = require('../config');
const dates = require('../lib/dates');
let server;
let origin;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
});

beforeEach(t => {
  t.mock.method(dates, 'today', () => '30/01/2022');
  fs.writeFileSync(database, JSON.stringify({
    nextOrderId: 1004,
    products: [{ id: 5, sku: 'OIL-002', name: 'Groundnut Oil', hsn: '1508', price: 1120, stock: 3, reserved: 1 }],
    customers: [{ id: 1, name: 'Test shop', openingBalance: 100, totalBilled: 0, totalSettled: 0, creditLimit: 2294.50 }]
  }));
});

after(async () => {
  if (server && server.listening) await new Promise(resolve => server.close(resolve));
  fs.rmSync(database, { force: true });
  fs.rmdirSync(directory);
});

async function request(url, expectedStatus, body, headers = {}) {
  const options = body === undefined ? { headers } : {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body)
  };
  const response = await fetch(origin + url, options);
  const content = await response.text();
  assert.equal(response.status, expectedStatus, url + ' returned ' + response.status);
  return response.headers.get('content-type').includes('application/json') ? JSON.parse(content) : content;
}

const cart = { items: [{ id: 5, qty: '2', price: 1 }], coupon: ' save10 ' };

test('capped cart, saved Khata sale, print, settlement and cancellation agree', async () => {
  const preview = await request('/api/pricing/preview', 200, cart);
  const order = await request('/api/orders', 201, { ...cart, customerId: 1, paymentMode: 'khata' });
  const saved = await request('/api/orders/' + order.id, 200);
  assert.deepEqual(saved, order);
  assert.equal(order.customer, 'Test shop');
  assert.equal(order.date, '30/01/2022');
  assert.equal(order.coupon, 'SAVE10');
  const expected = { subtotal: 2240, discount: 150, tax: 104.50, total: 2194.50 };
  for (const [field, value] of Object.entries(expected)) {
    assert.equal(preview.totals[field], value, 'preview ' + field);
    assert.equal(saved[field], value, 'saved ' + field);
  }
  const html = await request('/orders/' + order.id + '/invoice', 200);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]*>-₹150\.00</);
  assert.match(html, /Total GST\)<\/td><td[^>]*>₹104\.50</);
  assert.match(html, /Invoice Total<\/td><td[^>]*>₹2194\.50</);
  assert.equal((await request('/api/products', 200))[0].sellable, 0);
  assert.equal((await request('/api/customers', 200)).customers[0].balance, 2294.50);
  const report = await request('/api/reports/gst-reconciliation', 200);
  assert.equal(report.totalChecked, 1);
  assert.equal(report.mismatchCount, 0);

  const payment = await request('/api/customers/1/settle', 201, { amount: '25.25' });
  assert.equal(payment.customer.balance, 2269.25);
  assert.equal(payment.settlement.amount, 25.25);
  await request('/api/orders/' + order.id + '/cancel', 200, {});
  const dbAfterCancel = fs.readFileSync(database, 'utf8');
  await request('/api/orders/' + order.id + '/cancel', 400, {});
  assert.equal(fs.readFileSync(database, 'utf8'), dbAfterCancel);
  const [product] = await request('/api/products', 200);
  assert.deepEqual([product.stock, product.reserved, product.sellable], [3, 1, 2]);
  const ledger = await request('/api/customers', 200);
  assert.equal(ledger.customers[0].totalBilled, 0);
  assert.equal(ledger.customers[0].balance, 74.75);
  assert.deepEqual(ledger.settlements, [payment.settlement]);
  const dashboard = await request('/api/reports/dashboard', 200);
  assert.equal(dashboard.summary.grossRevenue, 0);
  assert.equal(dashboard.summary.cancelledCount, 1);
  assert.deepEqual(dashboard.recentAudit.map(row => row.action), ['ORDER_CANCELLED', 'KHATA_SETTLEMENT', 'ORDER_CREATED']);
  assert.equal((await request('/api/reports/gst-reconciliation', 200)).totalChecked, 0);
});

test('invalid carts and refused credits leave stock, balances and counters intact', async () => {
  const original = fs.readFileSync(database, 'utf8');
  for (const items of [[null], {}, [{ id: 999, qty: 1 }], ...[0, -1, '1.5', true, '1x'].map(qty => [{ id: 5, qty }])]) {
    await request('/api/pricing/preview', 400, { items });
    await request('/api/orders', 400, { items });
  }
  await request('/api/orders', 400, { items: [] });
  await request('/api/orders', 400, { ...cart, status: 'cancelled' });
  await request('/api/orders', 409, { items: [{ id: 5, qty: 2 }, { id: 5, qty: 1 }] });
  await request('/api/orders', 400, { ...cart, paymentMode: 'khata' });
  await request('/api/orders', 409, { ...cart, customerId: 1, paymentMode: 'khata', coupon: '' });
  for (const coupon of ['UNKNOWN', 'DIWALI20', 'WHOLESALE15']) {
    const body = { coupon, items: [{ id: 5, qty: 1 }] };
    const preview = await request('/api/pricing/preview', 200, body);
    assert.equal(preview.couponStatus.valid, false);
    assert.equal(preview.totals.discount, 0);
    await request('/api/orders', 400, body);
  }
  await request('/api/customers/1/settle', 400, { amount: 'bad' });
  await request('/api/customers/999/settle', 400, { amount: 10 });
  assert.equal(fs.readFileSync(database, 'utf8'), original);
});

test('explicit zero GST overrides an HSN slab for both preview and cash checkout', async () => {
  const db = JSON.parse(fs.readFileSync(database, 'utf8'));
  db.products[0].gstRate = 0;
  fs.writeFileSync(database, JSON.stringify(db));
  const preview = await request('/api/pricing/preview', 200, cart);
  const order = await request('/api/orders', 201, cart);
  assert.equal(preview.totals.tax, 0);
  assert.equal(order.tax, 0);
  assert.equal(order.total, 2090);
  assert.equal(order.paymentMode, 'cash');
  assert.equal((await request('/api/customers', 200)).customers[0].balance, 100);
  assert.match(await request('/orders/' + order.id + '/invoice', 200), /Invoice Total<\/td><td[^>]*>₹2090\.00</);
});

test('database export requires a configured key in the request header', async t => {
  const key = randomUUID();
  await request('/api/admin/export', 403);
  await request('/api/admin/export', 403, undefined, { 'X-Admin-Key': key });
  config.adminKey = key;
  t.after(() => { config.adminKey = undefined; });
  await request('/api/admin/export', 403);
  await request('/api/admin/export', 403, undefined, { 'X-Admin-Key': 'incorrect' });
  const exported = await request('/api/admin/export', 200, undefined, { 'X-Admin-Key': key });
  assert.equal(exported.nextOrderId, 1004);
  assert.equal(exported.products[0].id, 5);
});
