'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { snapshot, directory } = require('./backup');

// Keep the live read consistent even while the checkout process is writing.
const checks = {
  stock: `SELECT p.id FROM products p LEFT JOIN stock_movements m ON p.id=m.product_id
    GROUP BY p.id HAVING sum(signed_qty) IS NOT p.stock OR sum(kind='cutover')!=1`,
  invoice: `SELECT o.id FROM orders o LEFT JOIN invoices i ON i.order_id=o.id
    LEFT JOIN order_lines l ON l.order_id=o.id GROUP BY o.id
    HAVING i.order_id IS NULL OR sum(l.qty*l.price_paise) IS NOT o.subtotal_paise
      OR sum(l.discount_paise) IS NOT o.discount_paise OR sum(l.tax_paise) IS NOT o.tax_paise
      OR i.cgst_paise+i.sgst_paise!=o.tax_paise`,
  orders: `SELECT o.id FROM orders o LEFT JOIN cancellations c ON c.order_id=o.id
    LEFT JOIN ledger_entries d ON d.order_id=o.id AND d.kind='charge'
    LEFT JOIN ledger_entries r ON r.order_id=o.id AND r.kind='reversal'
    WHERE (o.status='cancelled')!=(c.order_id IS NOT NULL)
      OR (o.payment_mode='khata')!=(d.id IS NOT NULL)
      OR (o.payment_mode='khata' AND o.status='cancelled')!=(r.id IS NOT NULL)
      OR d.signed_paise!=o.total_paise OR d.customer_id!=o.customer_id
      OR r.signed_paise!=-o.total_paise OR r.customer_id!=o.customer_id`,
  payments: `SELECT s.id FROM settlements s LEFT JOIN ledger_entries l ON s.id=l.settlement_id
    WHERE l.id IS NULL OR l.customer_id!=s.customer_id OR l.signed_paise!=-s.amount_paise`,
  counters: `SELECT 1 WHERE NOT EXISTS(SELECT 1 FROM counters WHERE id=1
    AND next_order_id>coalesce((SELECT max(id) FROM orders),0)
    AND next_settlement_id>coalesce((SELECT max(id) FROM settlements),0))`
};

function inspect(file) {
  const db = new DatabaseSync(file, {readOnly:true});
  try {
    db.exec('BEGIN');
    require('../repositories/schema').assertPrepared(db);
    if (db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok' ||
        db.prepare('PRAGMA foreign_key_check').get()) throw Error('Integrity check failed');
    const counts = {};
    for (const [name,query] of Object.entries(checks))
      counts[name] = db.prepare('SELECT count(*) n FROM (' + query + ')').get().n;
    if (Object.values(counts).some(Boolean)) throw Error('Reconciliation failed ' + JSON.stringify(counts));
    return counts;
  } finally { db.close(); }
}

function restoreDrill(source,dir) {
  const start = performance.now();
  const scratch = fs.mkdtempSync(path.join(dir,'restore-'));
  try {
    const restored = path.join(scratch,'shop.sqlite');
    fs.copyFileSync(source,restored,fs.constants.COPYFILE_EXCL);
    inspect(restored);
    return Math.round(performance.now()-start);
  } finally { fs.rmSync(scratch,{recursive:true}); }
}

async function run(dir, create = false, hours = process.env.SHOPLEDGER_BACKUP_MAX_HOURS) {
  const live = inspect(path.join(dir,'shop.sqlite'));
  const folder = path.join(dir,'backups');
  const maxHours = Number(hours || 26);
  if (!Number.isFinite(maxHours) || maxHours <= 0) throw Error('Invalid backup age threshold');
  const latest = create ? await snapshot(dir) : fs.readdirSync(folder)
    .filter(name=>/^\d{13}-[a-f0-9-]{36}\.sqlite$/.test(name)).sort().at(-1);
  if (!latest) throw Error('Missing backup');
  const file = path.join(folder,path.basename(latest));
  const age = Date.now() - Number(path.basename(file).split('-')[0]);
  if (age < 0 || age > maxHours*3600000) throw Error('Backup age outside threshold');
  return {event:'maintenance', timestamp:new Date().toISOString(), live,
    backupAgeSeconds:Math.floor(age/1000), restoreMs:restoreDrill(file,dir)};
}

module.exports = {inspect,run};
if (require.main === module) {
  run(directory(),process.argv.includes('--backup')).then(result=>console.log(JSON.stringify(result)))
    .catch(error=>{
      const detail = /^(Reconciliation failed|Backup age|Missing backup|Integrity check)/.test(error.message)
        ? error.message : error.code || 'Check failed';
      console.error(JSON.stringify({event:'maintenance',error:detail}));
      process.exitCode = 1;
    });
}
