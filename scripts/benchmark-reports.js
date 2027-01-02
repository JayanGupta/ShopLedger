'use strict';
// Run as a standalone process so neither the live connection nor its settings are reused.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const {setImmediate:yieldTurn} = require('node:timers/promises');

function stats(samples) {
  const sorted = samples.slice().sort((a,b)=>a-b);
  const percentile = p => +sorted[Math.ceil(p*sorted.length)-1].toFixed(2);
  return {samples:sorted.length,p50Ms:percentile(.5),p95Ms:percentile(.95),maxMs:percentile(1)};
}

async function run(count) {
  assert.ok(Number.isSafeInteger(count) && count >= 100 && count <= 100000,'Use 100 to 100000 orders');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'shop-report-benchmark-'));
  process.env.NODE_ENV = 'test';
  process.env.SHOPLEDGER_DIR = dir;
  const connection = require('../repositories/connection');
  const reports = require('../services/reports');
  const {placeOrder} = require('../services/orders');
  const jobs = [];
  let stream;
  try {
    const seed = structuredClone(require('../data/demo.json'));
    seed.products[0].stock = 200;
    seed.orders = Array.from({length:count},(_,i)=>({
      id:i+1,date:'01/04/2026',customer:'Demo',status:'completed',
      items:[{id:1,qty:1,price:100,hsn:'1006'}],subtotal:100,discount:0,tax:5,total:105
    }));
    seed.nextOrderId = count+1;
    fs.writeFileSync(path.join(dir,'shop.json'),JSON.stringify(seed));
    const db = connection.open();
    const command = i=>({identity:{name:'benchmark',role:'manager'},path:'/api/orders',
      token:'sale-'+i,success:201,body:{items:[{id:1,qty:1}]}});
    async function checkouts(offset) {
      const times = [];
      for (let i=1;i<=50;i++) {
        await yieldTurn();
        const start = performance.now();
        const result = placeOrder(command(offset+i));
        times.push(performance.now()-start);
        assert.equal(result.value.id,count+offset+i);
        assert.equal(result.value.total,105);
      }
      return stats(times);
    }
    const baseline = await checkouts(0);
    // Pin a WAL snapshot before the first concurrent write, independent of worker scheduling.
    stream = reports.fullReport();
    await stream.next();
    const first = await stream.next();
    assert.ok(first.value.includes('"orderId":1,'));
    const start = performance.now();
    jobs.push(reports.readReport());
    for (let page=1;page<=3;page++)
      jobs.push(reports.readReport({from:'00000000',to:'99999999',page,limit:25}));
    const results = Promise.allSettled(jobs);
    await assert.rejects(reports.readReport({from:'00000000',to:'99999999',page:4,limit:25}),
      {code:'REPORT_BUSY'});
    const concurrent = await checkouts(50);
    assert.equal(placeOrder(command(100)).value.id,count+100);
    for (const job of await results) {
      if (job.status === 'rejected') throw job.reason;
      const data = job.value;
      const total = data.summary?.totalOrders ?? data.totalChecked;
      assert.ok(total>=count+50 && total<=count+100);
      assert.equal(data.summary?.reconciliationMismatchCount ?? data.mismatchCount,0);
      if (data.rows) assert.equal(data.rows.length,25);
    }
    const elapsedMs = Math.round(performance.now()-start);
    let tail;
    for await (const chunk of stream) tail=chunk;
    assert.equal(JSON.parse('{"rows":['+tail).totalChecked,count+50);
    const final = (await reports.readReport()).summary;
    assert.equal(final.totalOrders,count+100);
    assert.equal(final.grossRevenue,(count+100)*105);
    assert.equal(final.reconciliationMismatchCount,0);
    assert.equal(db.prepare('SELECT stock FROM products WHERE id=1').get().stock,100);
    assert.equal(db.prepare('SELECT count(*) n FROM operations').get().n,100);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    console.log(JSON.stringify({count,baseline,concurrent,elapsedMs,orders:final.totalOrders}));
  } finally {
    await Promise.allSettled(jobs);
    if (stream) await stream.return();
    connection.close();
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
  }
}

if (require.main === module) run(Number(process.argv[2] ?? 10000)).catch(error=>{
  console.error(error);
  process.exitCode = 1;
});
