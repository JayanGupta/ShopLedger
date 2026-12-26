var fs = require('fs');
var path = require('path');
var crypto = require('crypto');

var DB_FILE = path.join(__dirname, '..', 'data', 'db.json');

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

function createStore(options) {
  options = options || {};
  var filePath = options.filePath === undefined ? DB_FILE : options.filePath;
  var fileSystem = options.fs || fs;
  if (typeof filePath !== 'string' || !path.isAbsolute(filePath)) {
    throw new TypeError('Store file path must be absolute');
  }

  function read() {
    var raw = fileSystem.readFileSync(filePath, 'utf8');
    var parsed = JSON.parse(raw);
    return ensureStructure(parsed);
  }

  function write(db) {
    ensureStructure(db);
    var serialized = JSON.stringify(db, null, 2);
    if (typeof serialized !== 'string') throw new TypeError('Store snapshot is not serializable');
    JSON.parse(serialized);

    var directory = path.dirname(filePath);
    var basename = path.basename(filePath);
    var temporaryPath = path.join(directory, '.' + basename + '.' + process.pid + '.' + crypto.randomBytes(16).toString('hex') + '.tmp');
    var descriptor = null;
    try {
      descriptor = fileSystem.openSync(temporaryPath, 'wx', 0o600);
      fileSystem.writeFileSync(descriptor, serialized, 'utf8');
      fileSystem.fsyncSync(descriptor);
      fileSystem.closeSync(descriptor);
      descriptor = null;
      fileSystem.renameSync(temporaryPath, filePath);
    } catch (error) {
      if (descriptor !== null) {
        try { fileSystem.closeSync(descriptor); } catch (_) {}
      }
      try { fileSystem.unlinkSync(temporaryPath); } catch (_) {}
      throw error;
    }
  }

  function appendAudit(db, action, details) {
    if (!db.auditLog) db.auditLog = [];
    db.auditLog.unshift({
      ts: new Date().toISOString(),
      action: action,
      details: details || ''
    });
    if (db.auditLog.length > 100) db.auditLog = db.auditLog.slice(0, 100);
  }

  return { read: read, write: write, appendAudit: appendAudit };
}

var defaultStore = createStore({ filePath: DB_FILE });
exports.read = function () { return defaultStore.read.apply(defaultStore, arguments); };
exports.write = function () { return defaultStore.write.apply(defaultStore, arguments); };
exports.appendAudit = function () { return defaultStore.appendAudit.apply(defaultStore, arguments); };
exports.createStore = createStore;
