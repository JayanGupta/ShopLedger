const test = require('node:test');
const assert = require('node:assert/strict');
const {summarize} = require('../scripts/monitor');

test('monitor summarizes latency, contention and failures without disclosing log contents', async () => {
  const sale = {event:'request',route:'/orders',method:'POST',status:201,actor:'PRIVATE'};
  const rows = Array.from({length:20},(_,i)=>({...sale,durationMs:i+1,lockMs:0.5}));
  rows.push({...sale,route:'/reports/dashboard',method:'GET',durationMs:12,status:200},
    {...sale,route:'/customers/:id/settle',durationMs:99,status:503,outcome:'database_busy'},
    {event:'maintenance',error:'PRIVATE'});
  const report = await summarize(['PRIVATE', ...rows.map(row=>JSON.stringify(row))]);
  assert.equal(report.checkoutP95Ms,19);
  assert.equal(report.dashboardP95Ms,12);
  assert.equal(report.lockP95Ms,0.5);
  assert.equal(report.failedWrites,1);
  assert.equal(report.maintenanceFailures,1);
  assert.equal(report.busy,1);
  assert.equal(report.alert,true);
  assert.doesNotMatch(JSON.stringify(report),/PRIVATE/);
  assert.equal((await summarize([])).alert,true);
  assert.equal((await summarize([JSON.stringify(rows[0])])).alert,false);
});
