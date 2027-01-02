const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

test('SQLite imports once, serializes last-stock sales and replays operations', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'pos-'));
  process.env.SHOPLEDGER_DIR = dir;
  process.env.NODE_ENV = 'test';
  delete process.env.SHOPLEDGER_USERS;
  delete process.env.SHOPLEDGER_ORIGIN;
  for (const key of Object.keys(process.env)) if (key.startsWith('SHOPLEDGER_OIDC_')) delete process.env[key];
  const app = require('../server');
  const db = require('../lib/database');
  const server = app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  t.after(() => {
    server.close();
    db.close();
    fs.rmSync(dir,{recursive:true});
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = async (key, body, route = '/orders') => {
    const response = await fetch(base + '/api' + route, {method:'POST',
      headers:{'content-type':'application/json','Idempotency-Key':key},body:JSON.stringify(body)});
    return [response.status, await response.json()];
  };
  for (const url of ['/api/orders/1e2','/orders/0/invoice','/api/products?search=a&search=b',
    '/api/orders?cursor=20250230-1','/api/orders?status=bad','/api/orders?cursor=20260101-9007199254740992']) {
    assert.equal((await fetch(base+url)).status,400,url);
  }
  assert.equal((await post('invalid',{},'/orders/1.5/cancel'))[0],400);
  assert.equal((await post('large',{items:Array(251).fill({id:1,qty:1})}))[0],400);
  const logs = [];
  process.env.SHOPLEDGER_LOG = '1';
  t.mock.method(console,'log', line => logs.push(line));
  const sale = {items:[{id:1, qty:20}],paymentMode:'khata',customerId:1};
  const results = await Promise.all(['sale1','sale2'].map(k => post(k,sale)));
  assert.deepEqual(results.map(r => r[0]).sort(),[201,409]);
  assert.equal(logs.length,2);
  const events = logs.map(line=>JSON.parse(line));
  assert.equal(events.find(e=>e.status===409).outcome,'stock_conflict');
  const saved = events.find(e=>e.status===201);
  assert.ok(saved.durationMs >= saved.lockMs && saved.actor);
  assert.equal(db.open().prepare('SELECT request_id FROM audit_events').get().request_id,saved.requestId);
  assert.doesNotMatch(logs.join(''),/sale1|sale2|Demo Customer|items/);
  const index = results.findIndex(r => r[0] === 201);
  const key = 'sale' + (index+1);
  db.close();
  assert.deepEqual(await post(key,sale),results[index]);
  assert.equal((await post(key,{items:[]}))[0],409);
  const pay = () => post('pay',{amount:'11.25'},'/customers/1/settle');
  const payments = await Promise.all([pay(),pay()]);
  assert.equal(payments[0][0],201);
  assert.deepEqual(payments[0],payments[1]);
  const snapshot = db.read();
  assert.equal(snapshot.products[0].stock,0);
  assert.equal(snapshot.settlements.length,1);
  assert.equal(snapshot.orders.length,1);
  assert.equal(snapshot.auditLog.length,2);
  assert.equal(snapshot.customers[0].balance,2088.75);
  const summary = db.dashboard();
  assert.equal(summary.summary.totalOrders,1);
  assert.equal(db.dashboard(),summary);
  const readReport = async path=>{
    const response = await fetch(base+'/api/reports/'+path);
    assert.equal(response.status,200);
    return response.json();
  };
  assert.deepEqual((await readReport('dashboard')).summary,summary.summary);
  assert.equal((await readReport('gst-reconciliation?limit=1')).totalChecked,1);
  assert.equal((await readReport('gst-reconciliation')).rows.length,1);
  const cancel = await post('cancel',{},'/orders/1001/cancel');
  assert.equal(cancel[0],200);
  assert.equal(db.read().products[0].stock,20);
  assert.equal(db.dashboard().summary.cancelledCount,1);
  assert.equal((await readReport('dashboard')).summary.cancelledCount,1);
  assert.equal((await readReport('gst-reconciliation?limit=1')).totalChecked,0);
  assert.deepEqual(await readReport('gst-reconciliation'),{totalChecked:0,mismatchCount:0,totalDelta:0,rows:[]});
  const response = await fetch(base + '/api/orders?limit=1&status=cancelled');
  assert.equal((await response.json()).items[0].id,1001);
  assert.equal((await fetch(base + '/api/orders?limit=101')).status,400);
  assert.equal((await fetch(base + '/api/orders?from=2026-02-30')).status,400);
});
