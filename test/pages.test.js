const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

test('indexed register and warm dashboard on 5000 synthetic orders', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'shop-pages-'));
  process.env.NODE_ENV = 'test';
  process.env.SHOPLEDGER_DIR = dir;
  const db = require('../lib/database');
  t.after(() => { db.close(); fs.rmSync(dir,{recursive:true}); });
  const seed = require('../data/demo.json');
  seed.orders = Array.from({length:5000}, (_,i) => ({
    id:i+1,date:i<2500?'31/03/2026':'01/04/2026',customer:'Demo',status:'completed',
    items:[{id:1,qty:1,price:100,hsn:'1006'}],subtotal:100,discount:0,tax:5,total:105
  }));
  seed.nextOrderId = 5001;
  fs.writeFileSync(path.join(dir,'shop.json'),JSON.stringify(seed));
  db.open();
  const start = performance.now();
  let plan, fetched;
  const first = db.page({limit:25}, (sql,args,count) => {
    fetched = count;
    plan = db.open().prepare('EXPLAIN QUERY PLAN ' + sql).all(...args).map(row => row.detail).join(' ');
  });
  assert.match(plan,/ordered_sales/);
  assert.equal(fetched,26);
  t.diagnostic(plan + ' rows fetched=' + fetched);
  const second = db.page({limit:25,cursor:first.next});
  const read = performance.now();
  assert.equal(first.items.length,25);
  assert.equal(second.items[0].id,4975);
  assert.equal(db.page({limit:25,to:'20260331',status:'completed'}).items[0].id,2500);
  assert.equal(db.page({limit:25,search:'demo',from:'20260401'}).items[0].id,5000);
  const reports = require('../services/reports');
  const period = {from:'20250401',to:'20260331',page:2,limit:25};
  const page = reports.reconcile(period);
  assert.equal(page.rows.length,25);
  assert.equal(page.rows[0].orderId,2475);
  assert.equal(page.totalChecked,2500);
  assert.equal(page.hasMore,true);
  assert.equal(reports.reconcile({...period,page:100}).hasMore,false);
  const repository = require('../repositories/reports');
  const work = t.mock.method(repository,'background');
  const firstRead = reports.readReport(period);
  assert.equal(reports.readReport(period),firstRead);
  assert.deepEqual(await firstRead,page);
  assert.equal((await reports.readReport({...period,page:3})).rows[0].orderId,2450);
  assert.equal(work.mock.callCount(),1);
  const streams = [reports.fullReport(),reports.fullReport()];
  for (const stream of streams) await stream.next();
  assert.throws(()=>reports.fullReport(),{code:'REPORT_BUSY'});
  for (const stream of streams) await stream.return();
  let json = '', chunks = 0;
  for await (const chunk of reports.fullReport()) { json += chunk; chunks++; }
  assert.ok(chunks >= 52);
  assert.deepEqual(JSON.parse(json),reports.reconcile());
  const cold = performance.now();
  const dashboard = db.dashboard();
  const warm = performance.now();
  assert.equal(dashboard.summary.totalOrders,5000);
  assert.equal(dashboard.summary.grossRevenue,525000);
  assert.equal(dashboard.summary.reconciliationMismatchCount,0);
  for(let i=0;i<100;i++) assert.equal(db.dashboard(),dashboard);
  t.diagnostic(JSON.stringify({twoPagesMs:read-start,coldMs:warm-cold,warmMeanMs:(performance.now()-warm)/100}));
});
