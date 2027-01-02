'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const connection = require('../repositories/connection');
const shop = require('../repositories/shop');
const orders = require('../services/orders');
const customers = require('../services/customers');
const catalog = require('../services/catalog');
const reports = require('../services/reports');
const { ServiceError } = require('../services/errors');

function setup(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-service-'));
  process.env.SHOPLEDGER_DIR = dir;
  process.env.NODE_ENV = 'test';
  t.after(() => {
    connection.close();
    fs.rmSync(dir, {recursive:true});
  });
  return connection.open();
}

function command(path, body, token, success = 201) {
  return {identity:{name:'operator-test',role:'manager'}, path, body, token, success};
}

test('failed audit rolls back inventory, invoice, ledger, IDs and operation key before retry', t => {
  const db = setup(t);
  const sale = command('/api/orders', {
    items:[{id:1,qty:2}], customerId:1, paymentMode:'khata'
  }, 'retry-sale');
  const before = shop.read();
  db.exec(`CREATE TEMP TRIGGER reject_audit BEFORE INSERT ON audit_events
    BEGIN SELECT RAISE(ABORT,'audit unavailable'); END`);
  assert.throws(() => orders.placeOrder(sale), /audit unavailable/);
  assert.equal(db.isTransaction,false);
  assert.deepEqual(shop.read(),before);
  for (const table of ['operations','invoices','order_lines','users']) {
    assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0);
  }
  db.exec('DROP TRIGGER reject_audit');
  const result = orders.placeOrder(sale);
  assert.equal(result.value.id,1001);
  assert.deepEqual(orders.placeOrder(sale),result);
  const payment = command('/api/customers/1/settle', {amount:'10.25'}, 'payment');
  assert.equal(customers.recordSettlement(1,payment).value.customer.balance,199.75);
  const {receipt} = require('../services/operation');
  assert.deepEqual(receipt(payment.identity,'payment'),{saved:true,operation:'settlement',settlementId:501,orderId:null});
  assert.deepEqual(receipt({name:'different'},'payment'),{saved:false});
  const cancel = command('/api/orders/1001/cancel', {}, 'cancel', 200);
  assert.equal(orders.cancelOrder(1001,cancel).value.status,'cancelled');
  assert.equal(receipt(sale.identity,'retry-sale').operation,'created');
  assert.equal(receipt(sale.identity,'cancel').operation,'cancelled');
  assert.equal(shop.read().products[0].stock,20);
  assert.equal(customers.list().customers[0].balance,-10.25);
  const events = db.prepare(`SELECT request_id,subject FROM audit_events
    JOIN users ON users.id=audit_events.actor_id ORDER BY audit_events.id`).all();
  assert.deepEqual(events.map(e => e.request_id),['retry-sale','payment','cancel']);
  assert.ok(events.every(e => e.subject==='operator-test'));
  assert.equal(reports.dashboard().summary.cancelledCount,1);
});

test('dispatch receipt survives a later cancellation and stays actor scoped',t=>{
  setup(t);
  const sale = command('/api/orders',{items:[{id:1,qty:1}],status:'pending'},'create');
  const id = orders.placeOrder(sale).value.id;
  orders.completeOrder(id,command('/api/orders/'+id+'/complete',{},'dispatch',200));
  orders.cancelOrder(id,command('/api/orders/'+id+'/cancel',{},'void',200));
  const {receipt} = require('../services/operation');
  assert.deepEqual(receipt(sale.identity,'dispatch'),{saved:true,operation:'completed',orderId:id,settlementId:null});
  assert.deepEqual(receipt({name:'other'},'dispatch'),{saved:false});
});

test('catalog preview tolerates invalid coupons, checkout rejects them and reads stay side-effect free', t => {
  const db = setup(t);
  const version = db.prepare('SELECT total_changes() n').get().n;
  const body = {items:[{id:1,qty:2}],coupon:'unknown'};
  assert.equal(catalog.preview(body).couponStatus.valid,false);
  assert.equal(catalog.listProducts({search:'rice'})[0].sellable,20);
  assert.equal(orders.printInvoice(123),null);
  assert.deepEqual(reports.reconcile().rows,[]);
  assert.equal(db.prepare('SELECT total_changes() n').get().n,version);
  assert.throws(() => orders.placeOrder(command('/api/orders',body,'test')),
    e => e instanceof ServiceError && e.kind === 'invalid');
  assert.equal(shop.read().orders.length,0);
});

test('transport stays outside services and repositories, SQL stays out of routes and services', () => {
  for (const dir of ['routes','services','repositories']) {
    const base = path.join(__dirname,'..',dir);
    for (const name of fs.readdirSync(base).filter(n=>n.endsWith('.js'))) {
      const code = fs.readFileSync(path.join(base,name),'utf8');
      if (dir !== 'routes') assert.doesNotMatch(code,/require\(['"]express['"]\)|\b(req|res)\./,name);
      if (dir !== 'repositories') assert.doesNotMatch(code,/\.prepare\(|node:sqlite/,name);
      if (dir === 'routes') assert.doesNotMatch(code,/repositories\/|lib\/(store|database|records)/,name);
    }
  }
});
