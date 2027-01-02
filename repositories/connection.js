'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
let connection;

function open() {
  if (connection) return connection;
  if (process.env.NODE_TEST_CONTEXT && !process.env.SHOPLEDGER_DIR)
    throw Error('Tests must supply an isolated SHOPLEDGER_DIR');
  const dir = process.env.SHOPLEDGER_DIR || path.join(__dirname, '../runtime');
  if (process.env.NODE_TEST_CONTEXT && path.resolve(dir) === path.resolve(__dirname,'../runtime'))
    throw Error('Cannot use the shop database in tests');
  if (process.env.NODE_ENV === 'production') {
    if (!require('./location').privateDirectory(process.env.SHOPLEDGER_DIR))
      throw Error('Production requires a private absolute SHOPLEDGER_DIR outside public');
    // Read-only probe prevents accidental creation or migration during a normal boot.
    const probe = new DatabaseSync(path.join(dir,'shop.sqlite'), {readOnly:true});
    try {
      require('./schema').assertPrepared(probe);
    } finally { probe.close(); }
  } else {
    if (process.env.NODE_ENV !== 'test' && !fs.existsSync(path.join(dir,'shop.sqlite')))
      throw Error('No shop database. Use npm run import:json -- <source> or npm run demo for isolated sample data.');
    fs.mkdirSync(dir, { recursive:true, mode:0o700 });
  }
  const db = new DatabaseSync(path.join(dir, 'shop.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; BEGIN IMMEDIATE');
    require('../lib/migrate').upgrade(db,dir);
    db.exec('COMMIT');
    connection = db;
    return db;
  } catch (err) {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
    throw err;
  }
}
exports.open = open;
exports.close = () => { if (connection) connection.close(); connection = undefined; };
