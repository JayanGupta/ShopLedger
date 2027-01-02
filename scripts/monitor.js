'use strict';
const { createInterface } = require('node:readline');

function p95(samples) {
  if (!samples.length) return null;
  samples.sort((a,b)=>a-b);
  return samples[Math.ceil(samples.length * .95)-1];
}

// Consume a finite JSON-lines window. Never forward raw lines, actor names or URLs.
async function summarize(lines) {
  const checkout = [], dashboard = [], lock = [];
  const counts = {requests:0,failedWrites:0,serverErrors:0,stockConflicts:0,
    creditRejections:0,busy:0,maintenanceFailures:0,maintenanceRuns:0,ignored:0};
  for await (const line of lines) {
    let e;
    try { e = JSON.parse(line); } catch { counts.ignored++; continue; }
    if (e?.event === 'maintenance') {
      counts.maintenanceRuns++;
      if (e.error || !e.live || Object.values(e.live).some(n=>n!==0) ||
          !Number.isFinite(e.restoreMs)) counts.maintenanceFailures++;
      continue;
    }
    if (e?.event !== 'request' || !Number.isInteger(e.status) || !Number.isFinite(e.durationMs)) {
      counts.ignored++;
      continue;
    }
    counts.requests++;
    if (e.status >= 500) counts.serverErrors++;
    if (e.outcome === 'database_busy') counts.busy++;
    if (e.outcome === 'credit_rejected') counts.creditRejections++;
    if (e.outcome === 'stock_conflict') counts.stockConflicts++;
    if (Number.isFinite(e.lockMs)) lock.push(e.lockMs);
    if (e.method === 'POST' && ['/orders','/orders/:id/cancel','/customers/:id/settle'].includes(e.route)) {
      if (e.status >= 400) counts.failedWrites++;
      if (e.route === '/orders') checkout.push(e.durationMs);
    }
    if (e.method === 'GET' && e.route === '/reports/dashboard') dashboard.push(e.durationMs);
  }
  return {event:'window_summary', ...counts, checkoutP95Ms:p95(checkout),
    dashboardP95Ms:p95(dashboard), lockP95Ms:p95(lock),
    alert:Boolean(counts.maintenanceFailures || counts.serverErrors || counts.busy ||
      !(counts.requests || counts.maintenanceRuns))};
}

module.exports = {summarize};
if (require.main === module) {
  summarize(createInterface({input:process.stdin,crlfDelay:Infinity})).then(result=>{
    console.log(JSON.stringify(result));
    if (result.alert) process.exitCode = 1;
  }).catch(()=>{console.error('Monitoring input failed');process.exitCode = 1;});
}
