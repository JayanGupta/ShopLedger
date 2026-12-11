var fs = require('fs');
var path = require('path');

var DB_FILE = path.join(__dirname, '..', 'data', 'db.json');
var BACKUP_FILE = DB_FILE + '.bak';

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

exports.read = function () {
  var raw = fs.readFileSync(DB_FILE, 'utf8');
  var parsed = JSON.parse(raw);
  return ensureStructure(parsed);
};

exports.write = function (db) {
  ensureStructure(db);
  var data = JSON.stringify(db, null, 2);
  var tempFile = DB_FILE + '.' + process.pid + '.tmp';
  var backupTempFile = BACKUP_FILE + '.' + process.pid + '.tmp';

  try {
    if (fs.existsSync(DB_FILE)) {
      var current = fs.readFileSync(DB_FILE);
      JSON.parse(current.toString('utf8'));
      fs.writeFileSync(backupTempFile, current);
      fs.renameSync(backupTempFile, BACKUP_FILE);
    }
    fs.writeFileSync(tempFile, data);
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    try { if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile); } catch (cleanupErr) {}
    try { if (fs.existsSync(backupTempFile)) fs.unlinkSync(backupTempFile); } catch (cleanupErr) {}
    throw err;
  }
};

exports.appendAudit = function (db, action, details) {
  if (!db.auditLog) db.auditLog = [];
  db.auditLog.unshift({
    ts: new Date().toISOString(),
    action: action,
    details: details || ''
  });
  if (db.auditLog.length > 100) {
    db.auditLog = db.auditLog.slice(0, 100);
  }
};
