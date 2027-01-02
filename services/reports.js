'use strict';
const shop = require('../repositories/shop');
const reports = require('../lib/reports');
const repository = require('../repositories/reports');
let cached;

// Cache only aggregates. A local write, external commit or reopened DB invalidates them.
let revision;
const periods = new Map();
const pending = new Map();
let dashboard;
let running = 0;
function refresh() {
  const stamp = shop.version();
  if (!revision || stamp.db !== revision.db || stamp.local !== revision.local || stamp.remote !== revision.remote) {
    revision = stamp;
    periods.clear();
    pending.clear();
    dashboard = undefined;
  }
  return revision;
}

exports.readReport = function(filters) {
  const version = refresh();
  const key = filters ? JSON.stringify(filters) : 'dashboard';
  const period = filters && filters.from+':'+filters.to;
  if (!filters && dashboard) return Promise.resolve(dashboard);
  if (filters && periods.has(period))
    return Promise.resolve(formatPage(filters,repository.page(filters,version.db,periods.get(period))));
  if (pending.has(key)) return pending.get(key);
  if (running >= 4) return Promise.reject(Object.assign(Error('Report capacity reached'),{code:'REPORT_BUSY'}));
  running++;
  const task = repository.background(version.db,filters).then(result=>{
    if (version === revision) {
      if (!filters) dashboard = result;
      else {
        if (periods.size >= 16) periods.delete(periods.keys().next().value);
        periods.set(period,result.totals);
      }
    }
    return filters ? formatPage(filters,result) : result;
  }).finally(()=>{
    running--;
    if (pending.get(key) === task) pending.delete(key);
  });
  pending.set(key,task);
  return task;
};

let streams = 0;
exports.fullReport = function() {
  if (streams >= 2) throw Object.assign(Error('Report capacity reached'),{code:'REPORT_BUSY'});
  return streamRows();
};

async function* streamRows() {
  streams++;
  try { yield* serializeRows(); }
  finally { streams--; }
}

async function* serializeRows() {
  const {setImmediate:yieldTurn} = require('node:timers/promises');
  const {paise,rupees} = require('../lib/money');
  let totalChecked = 0, mismatchCount = 0, delta = 0;
  yield '{"rows":[';
  for (const orders of repository.batches()) {
    const batch = reports.getGstReconciliation({orders});
    yield (totalChecked ? ',' : '') + JSON.stringify(batch.rows).slice(1,-1);
    totalChecked += batch.totalChecked;
    mismatchCount += batch.mismatchCount;
    delta += paise(batch.totalDelta);
    await yieldTurn();
  }
  yield '],"totalChecked":'+totalChecked+',"mismatchCount":'+mismatchCount+',"totalDelta":'+rupees(delta)+'}';
};

exports.dashboard = function () {
  const stamp = shop.version();
  if (!cached || cached.db !== stamp.db || cached.local !== stamp.local || cached.remote !== stamp.remote) {
    cached = { ...stamp, value: require('../repositories/reports').dashboard(stamp.db) };
  }
  return cached.value;
};

exports.reconcile = function(filters) {
  if (!filters) return reports.getGstReconciliation(shop.read('orders'));
  return formatPage(filters,repository.page(filters));
};

function formatPage(filters,{totals,orders}) {
  return {totalChecked:totals.activeOrdersCount,mismatchCount:totals.reconciliationMismatchCount,
    totalDelta:totals.reconciliationTotalDelta,rows:reports.getGstReconciliation({orders}).rows,
    page:filters.page,hasMore:filters.page*filters.limit < totals.activeOrdersCount};
};
exports.exportData = () => shop.read();
