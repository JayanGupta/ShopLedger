'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { isDeepStrictEqual } = require('node:util');
const { paise } = require('./money');
const rows = require('../repositories/records');
const { computeTotals } = require('./pricing');

function legacy(db) {
  const source = {...db.prepare('SELECT nextOrderId,nextSettlementId FROM counters').get()};
  for (const table of ['products','customers','orders','settlements']) {
    source[table] = db.prepare('SELECT * FROM '+table+' ORDER BY id').all().map(r => {
      const data = JSON.parse(r.body);
      if (data.id !== r.id) throw Error('Invalid legacy primary key');
      return data;
    });
  }
  const audit = db.prepare('SELECT * FROM audit ORDER BY id DESC').all();
  source.auditLog = audit.map(r => JSON.parse(r.body));
  source.auditIds = audit.map(r => r.id);
  source.operations = db.prepare('SELECT * FROM operations').all();
  // Renames and removal of obsolete tables share the outer transaction.
  db.exec('DROP INDEX IF EXISTS ordered_sales; DROP INDEX IF EXISTS filtered_sales');
  for (const table of ['products','orders','customers','settlements','counters','operations','audit'])
    db.exec('ALTER TABLE '+table+' RENAME TO old_'+table);
  return source;
}

function seed(dir) {
  const source = path.join(dir,'shop.json');
  if (process.env.NODE_ENV !== 'test') throw Error('Use the explicit JSON import command before starting');
  return JSON.parse(fs.readFileSync(fs.existsSync(source) ? source : path.join(__dirname,'../data/demo.json'),'utf8'));
}
function verifyFields(expected,actual,label) {
  if (!actual) throw Error('Missing '+label);
  for (const [field,value] of Object.entries(expected)) {
    if (!isDeepStrictEqual(value,actual[field])) throw Error('Migration mismatch: '+label+' '+field);
  }
}
function verify(db,data) {
  for (const key of ['products','customers','settlements','orders']) {
    const records = new Map(rows[key](db).map(r => [r.id,r]));
    if (records.size !== data[key].length) throw Error('Count mismatch: '+key);
    for (const source of data[key]) verifyFields(source,records.get(source.id),key+' '+source.id);
  }
  if (!isDeepStrictEqual(rows.events(db),data.auditLog)) throw Error('Audit history mismatch');
  const ops = db.prepare(`SELECT u.subject actor,o.operation_id token,o.request_digest digest,
    o.response_status status,o.response FROM operations o JOIN users u ON u.id=o.actor_id ORDER BY actor,token`).all();
  const original = db.prepare('SELECT * FROM old_operations ORDER BY actor,token').all();
  if (!isDeepStrictEqual(ops,original)) throw Error('Operation history mismatch');
}

function populate(db,data) {
  if (!Number.isSafeInteger(data.nextOrderId) || !Number.isSafeInteger(data.nextSettlementId) ||
      data.orders.some(o => o.id >= data.nextOrderId) || data.settlements.some(s => s.id >= data.nextSettlementId))
    throw Error('Unsafe next ID');
  db.prepare('INSERT INTO counters VALUES(1,?,?)').run(data.nextOrderId,data.nextSettlementId);
  const now = new Date().toISOString();
  for (const p of data.products) {
    db.prepare('INSERT INTO products VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(p.id,p.sku,p.name,p.category ?? null,
      p.unit ?? null,p.hsn ?? null,paise(p.price),p.stock,p.reserved ?? 0,p.reorderLevel ?? null,p.gstRate ?? null);
    db.prepare("INSERT INTO stock_movements(product_id,kind,signed_qty,created_at) VALUES(?,'cutover',?,?)")
      .run(p.id,p.stock,now);
  }
  for (const c of data.customers) {
    db.prepare('INSERT INTO customers VALUES(?,?,?,?,?,?)').run(c.id,c.name,c.phone ?? null,c.type ?? null,
      c.gstin ?? null,c.creditLimit == null ? null : paise(c.creditLimit));
    rows.post(db,c.id,'opening',paise(c.openingBalance ?? 0));
  }
  for (const o of data.orders) {
    const totals = o.invoiceTotals || computeTotals(o.items,o.coupon);
    rows.sale(db,o,null,totals);
  }
  for (const s of data.settlements) rows.settle(db,s,null);
  const accounts = new Map(rows.customers(db).map(c => [c.id,c]));
  for (const c of data.customers) {
    const actual = accounts.get(c.id);
    const gap = paise(c.totalSettled ?? actual.totalSettled) - paise(actual.totalSettled);
    if (gap < 0) throw Error('Payments exceed stored settlements for customer '+c.id);
    if (gap) rows.post(db,c.id,'legacy_credit',-gap);
  }
  for (let i=data.auditLog.length-1;i>=0;i--) rows.audit(db,data.auditLog[i],data.auditIds?.[i]);
  for (const op of data.operations || []) {
    const result = JSON.parse(op.response);
    const payment = result.settlement?.id ?? null;
    db.prepare('INSERT INTO operations VALUES(?,?,?,?,?,?,?)').run(rows.user(db,op.actor),op.token,op.digest,
      payment == null ? result.id ?? null : null,payment,op.status,op.response);
  }
}

exports.upgrade = function (db,dir,source) {
  if (!db.isTransaction) throw Error('Migration requires transaction');
  const version = db.prepare('PRAGMA user_version').get().user_version;
  const guards = fs.readFileSync(path.join(__dirname,'guards.sql'),'utf8');
  if (version === 2) {
    db.exec(guards);
    return;
  }
  if (version !== 0) throw Error('Unsupported database version '+version);
  const existing = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='orders'").get();
  const data = existing ? legacy(db) : source ?? seed(dir);
  db.exec(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
  for (const table of ['order_lines','invoices','stock_movements','ledger_entries','cancellations',
    'audit_events','operations','settlements']) {
    for (const action of ['DELETE','UPDATE']) db.exec(`CREATE TRIGGER lock_${table}_${action}
      BEFORE ${action} ON ${table} BEGIN SELECT RAISE(ABORT,'Immutable record'); END`);
  }
  db.exec(guards);
  populate(db,data);
  if (!existing) {
    const balances = new Map(rows.customers(db).map(c => [c.id, c]));
    for (const c of data.customers) {
      for (const field of ['balance','totalBilled','totalSettled']) {
        if (c[field] != null && paise(balances.get(c.id)[field]) !== paise(c[field]))
          throw Error('Imported account mismatch: ' + c.id + ' ' + field);
      }
    }
  }
  if (existing) {
    verify(db,data);
    for (const table of ['products','orders','customers','settlements','counters','operations','audit'])
      db.exec('DROP TABLE old_'+table);
  }
  if (db.prepare('PRAGMA foreign_key_check').get() || db.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok')
    throw Error('Migration integrity check failed');
  db.exec('PRAGMA user_version=2');
};
