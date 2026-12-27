'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { createHash } = require('node:crypto');
const repository = require('../lib/database');

function fixture(t, bad = false) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'shop-v2-'));
  process.env.SHOPLEDGER_DIR = dir;
  t.after(() => {
    repository.close();
    fs.rmSync(dir,{recursive:true});
  });
  const file = path.join(dir,'shop.sqlite');
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE counters(id INTEGER PRIMARY KEY,nextOrderId INTEGER,nextSettlementId INTEGER);
    INSERT INTO counters VALUES(1,1020,520);
    CREATE TABLE operations(actor TEXT,token TEXT,digest TEXT,status INTEGER,response TEXT,PRIMARY KEY(actor,token));
  `);
  const request = {items:[{id:1,qty:2}]};
  const order = {id:1001,customerId:1,customer:'Demo Customer',date:'31/03/2026',paymentMode:'khata',
    coupon:'',status:'completed',items:[1,1].map(qty => ({id:1,sku:'DEMO-1',name:'Demo Rice',hsn:'1006',qty,price:100})),
    subtotal:200,discount:0,tax:10,total:210};
  const data = {
    products:require('../data/demo.json').products,
    customers:[{id:1,name:'Demo Customer',creditLimit:5000,openingBalance:10,totalBilled:210,
      totalSettled:30,balance:bad ? 1 : 190}],
    orders:[order],
    settlements:[{id:502,customerId:1,customerName:'Demo Customer',amount:25,date:'01/04/2026',mode:'upi',note:'received'}],
    audit:[{actor:'system',ts:'2026-04-01T05:00:00Z',action:'KHATA_SETTLEMENT',details:'payment'}]
  };
  for (const [table,list] of Object.entries(data)) {
    db.exec('CREATE TABLE '+table+'(id INTEGER PRIMARY KEY, body TEXT NOT NULL)');
    for (const r of list) db.prepare('INSERT INTO '+table+' VALUES(?,?)').run(r.id ?? 17,JSON.stringify(r));
  }
  const digest = createHash('sha256').update(JSON.stringify(['/api/orders',request])).digest('hex');
  db.prepare('INSERT INTO operations VALUES(?,?,?,?,?)').run('system','retry',digest,201,JSON.stringify(order));
  db.close();
  return {file,request,order};
}

test('legacy migration is repeatable and preserves retry responses, IDs, invoices and balances', t => {
  const {request,order} = fixture(t);
  const db = repository.open();
  assert.equal(db.prepare('PRAGMA user_version').get().user_version,2);
  assert.equal(db.prepare('PRAGMA foreign_key_check').get(),undefined);
  assert.equal(db.prepare("SELECT count(*) n FROM sqlite_master WHERE name LIKE 'old_%'").get().n,0);
  assert.equal(db.prepare('SELECT id FROM audit_events').get().id,17);
  assert.equal(db.prepare("SELECT signed_paise FROM ledger_entries WHERE kind='legacy_credit'").get().signed_paise,-500);
  const state = repository.read();
  assert.equal(state.nextOrderId,1020);
  assert.equal(state.nextSettlementId,520);
  assert.equal(state.products[0].stock,20);
  assert.equal(state.customers[0].balance,190);
  assert.equal(state.orders[0].invoiceTotals.sgst,5);
  const replay = require('../services/operation').execute({
    identity: { name: 'system', role: 'system' }, token: 'retry',
    path: '/api/orders', body: request, success: 201
  }, () => assert.fail('must not rerun sale'));
  assert.equal(replay.status,201);
  assert.deepEqual(replay.value,order);
  assert.throws(() => db.exec('DELETE FROM ledger_entries'),/Immutable/);
  assert.throws(() => db.exec('UPDATE order_lines SET qty=2'),/Immutable/);
  assert.throws(() => db.exec('UPDATE products SET stock=-1'),/CHECK/);
  assert.throws(() => db.exec('DELETE FROM products'),/FOREIGN KEY/);
  repository.close();
  assert.deepEqual(repository.read(),state);
  const conn = repository.open();
  conn.exec('BEGIN IMMEDIATE');
  const sale = repository.read('cancel',1001);
  assert.ok(require('../lib/orders').cancel(sale,1001).ok);
  repository.write(sale);
  conn.exec('COMMIT');
  assert.equal(repository.read().products[0].stock,22);
  assert.equal(repository.read().customers[0].balance,-20);
  assert.equal(conn.prepare("SELECT count(*) n FROM stock_movements WHERE kind='release'").get().n,1);
});

test('a reconciliation failure rolls back the entire schema change', t => {
  const {file} = fixture(t,true);
  assert.throws(() => repository.open(),/Migration mismatch/);
  const old = new DatabaseSync(file,{readOnly:true});
  try {
    assert.equal(old.prepare('PRAGMA user_version').get().user_version,0);
    assert.equal(JSON.parse(old.prepare('SELECT body FROM customers').get().body).balance,1);
    assert.equal(old.prepare('SELECT count(*) n FROM operations').get().n,1);
    assert.equal(old.prepare("SELECT name FROM sqlite_master WHERE name='ledger_entries'").get(),undefined);
  } finally { old.close(); }
});
