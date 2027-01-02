var fs = require('fs');
var path = require('path');
var { randomUUID } = require('node:crypto');

const database = require('./database');

function ensureStructure(db) {
  if (!db.products) db.products = [];
  if (!db.orders) db.orders = [];
  if (!db.customers) db.customers = [];
  if (!db.settlements) db.settlements = [];
  if (!db.auditLog) db.auditLog = [];
  if (!db.nextOrderId) db.nextOrderId = 1001;
  if (!db.nextSettlementId) db.nextSettlementId = 501;
  return db;
}

exports.read = (...args) => database.read(...args);
exports.write = database.write;

function saveSnapshot(db, file) {
  ensureStructure(db);
  const tmp = path.join(path.dirname(file), randomUUID() + '.tmp.json');
  const data = JSON.stringify(db, null, 2);
  try {
    fs.writeFileSync(tmp, data, { flag: 'wx', mode: 0o600, flush: true });
    fs.renameSync(tmp, file);
  } catch (err) {
    if (err.code !== 'EEXIST') {
      try { fs.unlinkSync(tmp); } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') console.error('Temporary file cleanup failed', cleanupError.code);
      }
    }
    throw err;
  }
}

exports.saveSnapshot = saveSnapshot;

exports.appendAudit = function (db, action, details) {
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    actor: require('./access').current().name,
    ts: new Date().toISOString(),
    action: action,
    details: details || ''
  });

};
