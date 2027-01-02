'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { privateDirectory } = require('../repositories/location');
const { inspect } = require('./maintenance');
const { upgrade } = require('../lib/migrate');

// The original JSON remains authoritative until the verified database is published.
function importJson(source,dir) {
  if (!source) throw Error('Provide the path to the legacy db.json');
  const input = fs.readFileSync(source);
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  if (!privateDirectory(dir)) throw Error('Use a private directory outside public');
  const target = path.join(dir,'shop.sqlite');
  function assertEmpty() {
    if (['','-wal','-shm','-journal'].some(ext=>fs.existsSync(target+ext)))
      throw Error('Destination already contains SQLite data');
  }
  assertEmpty();
  const backups = path.join(dir,'backups');
  fs.mkdirSync(backups,{recursive:true,mode:0o700});
  const name = 'legacy-'+randomUUID()+'.json';
  const copy = path.join(backups,name);
  fs.writeFileSync(copy,input,{flag:'wx',mode:0o600,flush:true});
  if (!fs.readFileSync(copy).equals(input)) throw Error('Backup verification failed');

  const scratch = fs.mkdtempSync(path.join(dir,'import-'));
  try {
    const file = path.join(scratch,'shop.sqlite');
    const db = new DatabaseSync(file);
    try {
      db.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE');
      upgrade(db,scratch,JSON.parse(input.toString('utf8')));
      db.exec('COMMIT');
    } finally { db.close(); }
    const checks = inspect(file);
    if (!fs.readFileSync(source).equals(input)) throw Error('Source changed during import');
    assertEmpty();
    // Same-volume hard link publishes atomically and refuses to replace a concurrent file.
    try { fs.linkSync(file,target); }
    catch (error) {
      if (!['EPERM','ENOTSUP','EOPNOTSUPP'].includes(error.code)) throw error;
      // Some Windows volumes disallow hard links. Writers must be stopped during import.
      fs.copyFileSync(file,target,fs.constants.COPYFILE_EXCL);
      inspect(target);
    }
    return {backup:name,checks};
  } finally { fs.rmSync(scratch,{recursive:true}); }
}
module.exports = {importJson};
if (require.main === module) {
  try {
    const dir = path.resolve(process.env.SHOPLEDGER_DIR || path.join(__dirname,'../runtime'));
    console.log(JSON.stringify(importJson(process.argv[2],dir)));
  } catch (error) {
    // Parsing errors may contain private source data.
    console.error('Import failed. Check source, balances, destination and permissions.',error.code || error.name);
    process.exitCode = 1;
  }
}
