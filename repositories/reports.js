'use strict';
const {rupees} = require('../lib/money');
const inventory = require('../lib/inventory');
const records = require('./records');

// Aggregate in paise. Split the rate multiplication to keep intermediates in integer range.
exports.summary = function(db, from='00000000', to='99999999') {
  const row = db.prepare(`
    WITH lines AS (
      SELECT o.id, l.qty*l.price_paise gross, l.discount_paise discount,
        l.qty*l.price_paise-l.discount_paise taxable, l.rate_bps rate, l.tax_paise tax
      FROM orders o JOIN order_lines l ON l.order_id=o.id
      WHERE o.status!='cancelled' AND o.business_date BETWEEN ? AND ?
    ), amounts AS (
      SELECT id, sum(gross) gross, sum(discount) discount, sum(tax) tax,
        max(tax != taxable/10000*rate + (taxable%10000*rate+5000)/10000) bad_rate
      FROM lines GROUP BY id
    )
    SELECT count(*) checked, count(*) FILTER (WHERE o.status='pending') pending,
      sum(o.total_paise) revenue, sum(o.tax_paise) taxes, sum(o.discount_paise) discounts,
      sum(abs(coalesce(a.gross-a.discount+a.tax,0)-o.total_paise)) delta,
      count(*) FILTER (WHERE i.order_id IS NULL OR a.id IS NULL OR a.bad_rate
        OR a.gross!=o.subtotal_paise OR a.discount!=o.discount_paise OR a.tax!=o.tax_paise
        OR (a.tax+1)/2!=i.cgst_paise OR a.tax/2!=i.sgst_paise) mismatches
    FROM orders o LEFT JOIN amounts a ON a.id=o.id LEFT JOIN invoices i ON i.order_id=o.id
    WHERE o.status!='cancelled' AND o.business_date BETWEEN ? AND ?
  `).get(from,to,from,to);
  return {
    activeOrdersCount:row.checked, pendingCount:row.pending,
    grossRevenue:rupees(row.revenue || 0), totalTaxCollected:rupees(row.taxes || 0),
    totalDiscountGiven:rupees(row.discounts || 0),
    reconciliationMismatchCount:row.mismatches, reconciliationTotalDelta:rupees(row.delta || 0)
  };
};

exports.page = function({from,to,limit,page},db=require('./connection').open(),cachedTotals) {
  const totals = cachedTotals || exports.summary(db,from,to);
  const ids = db.prepare(`SELECT id FROM orders WHERE status!='cancelled'
    AND business_date BETWEEN ? AND ? ORDER BY business_date DESC,id DESC LIMIT ? OFFSET ?`)
    .all(from,to,limit,(page-1)*limit).map(row=>row.id);
  return {totals,orders:records.orders(db,ids,true)};
};

function filename(db) {
  return db.prepare('PRAGMA database_list').all().find(row=>row.name==='main').file;
}

exports.background = function(db,filters) {
  const {Worker} = require('node:worker_threads');
  return new Promise((resolve,reject)=>{
    const worker = new Worker(require.resolve('./report-worker'),{
      workerData:{file:filename(db),filters},env:{}
    });
    worker.once('message',resolve);
    worker.once('error',reject);
    worker.once('exit',()=>reject(Error('Report worker exited before returning results')));
  });
};

// Preserve ascending order and keep one consistent snapshot across streamed chunks.
exports.batches = function*() {
  const {DatabaseSync} = require('node:sqlite');
  const file = filename(require('./connection').open());
  const reader = new DatabaseSync(file,{readOnly:true});
  try {
    reader.exec('PRAGMA busy_timeout=5000; BEGIN');
    const select = reader.prepare("SELECT id FROM orders WHERE id>? AND status!='cancelled' ORDER BY id LIMIT 100");
    let cursor = 0;
    for (;;) {
      const ids = select.all(cursor).map(row=>row.id);
      if (!ids.length) break;
      yield records.orders(reader,ids,true);
      cursor = ids.at(-1);
    }
  } finally { reader.close(); }
};

exports.dashboard = function(db) {
  const totals = exports.summary(db);
  const cancelledCount = db.prepare("SELECT count(*) n FROM orders WHERE status='cancelled'").get().n;
  const due = db.prepare('SELECT sum(balance) due FROM account_balances').get().due;
  return {
    summary:{...totals,cancelledCount,totalOrders:totals.activeOrdersCount+cancelledCount,
      totalKhataReceivable:rupees(due || 0),inventory:inventory.summarize(records.products(db))},
    recentAudit:records.events(db,12)
  };
};
