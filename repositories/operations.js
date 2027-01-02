'use strict';
const { open } = require('./connection');
const records = require('./records');

// Run synchronous work on the same locked connection from lookup through audit and replay.
exports.transaction = function (identity, requestId, work) {
  const db = open();
  require('../lib/telemetry').acquireWriter(db);
  try {
    const actorId = records.user(db, identity.name, identity.role);
    const result = work({ db, actorId, identity, requestId });
    if (result?.then) throw new TypeError('SQLite transaction callbacks must be synchronous');
    db.exec('COMMIT');
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
};

exports.receipt = function(subject,token) {
  return open().prepare(`SELECT order_id,settlement_id,response_status,
    json_extract(response,'$.status') AS original_status FROM operations
    JOIN users ON users.id=operations.actor_id
    WHERE users.subject=? AND users.active=1 AND operation_id=?`).get(subject,token);
};

exports.find = function ({db, actorId}, token) {
  return db.prepare('SELECT request_digest, response_status, response FROM operations WHERE actor_id=? AND operation_id=?')
    .get(actorId, token);
};

exports.save = function ({db, actorId}, token, digest, status, value) {
  db.prepare(`INSERT INTO operations(actor_id, operation_id, request_digest, order_id, settlement_id,
    response_status, response) VALUES(?,?,?,?,?,?,?)`).run(
    actorId, token, digest, value.id ?? null, value.settlement?.id ?? null, status, JSON.stringify(value)
  );
};
