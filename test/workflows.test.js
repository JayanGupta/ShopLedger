'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const testDir = fs.mkdtempSync(path.join(os.tmpdir(),'shop-workflows-'));
process.env.SHOPLEDGER_DIR = testDir;
process.env.NODE_ENV = 'test';
test.after(() => {
  require('../lib/database').close();
  fs.rmSync(testDir,{recursive:true});
});
const store = require('../lib/store');
const shop = require('../repositories/shop');
const orders = require('../lib/orders');
const invoice = require('../lib/invoice');
const config = require('../config');
const ledger = require('../lib/ledger');
const orderRouter = require('../routes/orders');
const reportRouter = require('../routes/reports');

test('individual role permissions cover sale, cancellation, settlement, export and invoices', () => {
  const access = require('../lib/access');
  for (const role of ['manager', 'cashier', 'accountant']) {
    const gate = access.middleware([{ name: 'alice', password: 'fixture-only', role }]);
    function invoke(method, path, signed = true) {
      let status = 200;
      const req = { method, path, is: () => true, get: key => key === 'Authorization' && signed ?
        'Basic ' + Buffer.from('alice:fixture-only').toString('base64') : undefined };
      const res = { set() {}, status(n) { status = n; return this; }, json() {} };
      gate(req, res, () => {
        const db = {};
        store.appendAudit(db, 'TEST');
        assert.equal(db.auditLog[0].actor, 'alice');
      });
      return status;
    }
    assert.equal(invoke('GET', '/orders/1/invoice', false), 401);
    assert.equal(invoke('GET', '/orders/1/invoice'), 200);
    assert.equal(invoke('GET', '/API/admin/export/'), role === 'cashier' ? 403 : 200);
    assert.equal(invoke('POST', '/api/orders/1/cancel'), role === 'manager' ? 200 : 403);
    assert.equal(invoke('POST', '/api/orders/1/complete'), role === 'manager' ? 200 : 403);
    for (const url of ['/api/orders', '/api/customers/1/settle'])
      assert.equal(invoke('POST', url), role === 'accountant' ? 403 : 200);
  }
});

test('pending dispatch is audited once and does not rebill or deduct stock',()=>{
  const before = store.read();
  const order = submit({items:[{id:1,qty:1}],paymentMode:'khata',customerId:1,status:'pending'});
  assert.equal(order.code,201);
  const id = String(order.data.id);
  const charged = store.read();
  const complete = key => request(orderRouter,'/orders/:id/complete',{}, {'Idempotency-Key':key},id);
  assert.equal(complete('dispatch').code,200);
  assert.equal(complete('dispatch').code,200);
  assert.equal(complete('new').code,409);
  const done = store.read();
  assert.equal(done.orders[0].status,'completed');
  assert.deepEqual(done.products,charged.products);
  assert.deepEqual(done.customers,charged.customers);
  assert.equal(done.auditLog.filter(e=>e.action==='ORDER_COMPLETED').length,1);
  assert.equal(request(orderRouter,'/orders/:id/cancel',{},{},id).code,200);
  assert.equal(complete('after').code,409);
  assert.deepEqual(store.read().products,before.products);
});

function fixture(t) {
  const db = {
    products: [{ id: 1, stock: 6, reserved: 2, price: 100, hsn: '1006', name: 'Rice' }],
    customers: [{ id: 1, creditLimit: 500, totalBilled: 0, balance: 0 }],
    orders: [], auditLog: [], nextOrderId: 1
  };
  t.mock.method(shop, 'read', () => db);
  t.mock.method(shop, 'write', () => {});
  return db;
}

function request(router, url, body, headers = {}, id = '1') {
  const handler = router.stack.find(layer => layer.route.path === url &&
    layer.route.methods[body ? 'post' : 'get']).route.stack[0].handle;
  const res = {
    code: 200,
    status(n) { this.code = n; return this; },
    sendStatus(n) { this.code = n; },
    json(data) { this.data = data; }
  };
  handler({ body, params: { id }, originalUrl:url, query: {}, get: key => headers[key] }, res);
  return res;
}

const sale = { items: [{ id: 1, qty: 2 }, { id: '1', qty: '2' }], customerId: 1, paymentMode: 'khata' };
const submit = body => request(orderRouter, '/orders', body);

test('preview and checkout reject invalid later lines and combined demand above sellable', t => {
  const db = fixture(t);
  const before = structuredClone(db);
  for (const qty of [undefined, null, false, 'x', 1.5, 3]) {
    const body = { ...sale, items: [sale.items[0], { id: '1', qty }] };
    const expected = qty === 3 ? 409 : 400;
    assert.equal(request(reportRouter, '/pricing/preview', body).code, expected);
    assert.equal(submit(body).code, expected);
  }
  for (const invalid of [{ status: 'cancelled' }, { paymentMode: [] }, { customerId: 9 },
    { customer: {} }, { coupon: [] }, { items: [null] }, { items: 'x' }]) {
    assert.equal(submit({ ...sale, ...invalid }).code, 400);
  }
  assert.deepEqual(db, before);
  assert.equal(shop.write.mock.callCount(), 0);
});

test('Khata checkout and cancellation reverse stock and debit exactly once', t => {
  const db = fixture(t);
  const preview = request(reportRouter, '/pricing/preview', sale);
  const result = submit(sale);
  assert.equal(result.code, 201);
  assert.deepEqual(result.data.invoiceTotals, preview.data.totals);
  assert.equal(db.products[0].stock, 2);
  assert.equal(db.customers[0].balance, 420);
  const cancel = () => request(orderRouter, '/orders/:id/cancel', {});
  assert.equal(cancel().code, 200);
  assert.equal(cancel().code, 400);
  assert.equal(db.products[0].stock, 6);
  assert.equal(db.products[0].reserved, 2);
  assert.equal(db.customers[0].balance, 0);
  assert.deepEqual(db.auditLog.map(entry => entry.action), ['ORDER_CANCELLED', 'ORDER_CREATED']);
  assert.equal(shop.write.mock.callCount(), 2);
});

test('missing reversal records leave all remaining records intact', t => {
  const db = fixture(t);
  submit(sale);
  for (const key of ['products', 'customers']) {
    const damaged = structuredClone(db);
    damaged[key] = [];
    const before = structuredClone(damaged);
    assert.equal(orders.cancel(damaged, 1).ok, false);
    assert.deepEqual(damaged, before);
  }
});

test('invoice snapshot survives a rule change after serialization', t => {
  fixture(t);
  const order = JSON.parse(JSON.stringify(submit({ ...sale, coupon: 'WELCOME' }).data));
  const previous = config.coupons.WELCOME.active;
  t.after(() => { config.coupons.WELCOME.active = previous; });
  config.coupons.WELCOME.active = false;
  assert.equal(invoice.computeInvoiceFigures(order).total, 399);
});

test('settlement rejects invalid precision and respects a zero credit limit', t => {
  const db = fixture(t);
  db.customers[0].creditLimit = 0;
  db.nextSettlementId = 1;
  assert.equal(submit(sale).code, 409);
  for (const amount of [true, [1], '1e2', '1.001', -2, 0]) {
    assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  }
  db.customers[0].openingBalance = 20;
  assert.equal(ledger.recordSettlement(db, 1, '10.25').customer.balance, 9.75);
});

test('export requires a configured header key', t => {
  const db = fixture(t);
  const previous = config.adminKey;
  t.after(() => { config.adminKey = previous; });
  const read = key => request(reportRouter, '/admin/export', null, { 'X-Admin-Key': key });
  config.adminKey = undefined;
  assert.equal(read().code, 403);
  config.adminKey = 'fixture';
  assert.equal(read('wrong').code, 403);
  assert.equal(read('fixture').data, db);
});

test('failed snapshot replacement preserves the prior file and cleans up', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-'));
  const file = path.join(dir, 'test.json');
  t.after(() => fs.rmSync(dir, { recursive: true }));
  store.saveSnapshot({ nextOrderId: 9 }, file);
  store.saveSnapshot({ nextOrderId: 10 }, file);
  t.mock.method(fs, 'renameSync', () => { throw Error('simulated failure'); });
  assert.throws(() => store.saveSnapshot({ nextOrderId: 11 }, file), /simulated/);
  assert.equal(JSON.parse(fs.readFileSync(file)).nextOrderId, 10);
  assert.deepEqual(fs.readdirSync(dir), ['test.json']);
});
