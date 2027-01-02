'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync, backup } = require('node:sqlite');
const { randomUUID } = require('node:crypto');

function directory() {
  if (process.env.NODE_ENV === 'production' && !require('../repositories/location').privateDirectory(process.env.SHOPLEDGER_DIR))
    throw Error('Production requires a private absolute SHOPLEDGER_DIR outside public');
  return process.env.SHOPLEDGER_DIR || path.join(__dirname,'../runtime');
}

async function snapshot(dir = directory()) {
  const target = path.join(dir,'backups', Date.now() + '-' + randomUUID() + '.sqlite');
  fs.mkdirSync(path.dirname(target),{recursive:true,mode:0o700});
  const pending = target + '.partial';
  const live = new DatabaseSync(path.join(dir,'shop.sqlite'),{readOnly:true});
  try { await backup(live,pending); } finally { live.close(); }
  const copy = new DatabaseSync(pending,{readOnly:true});
  try {
    if (copy.prepare('PRAGMA integrity_check').get().integrity_check !== 'ok') throw Error('Integrity check failed');
    if (copy.prepare('PRAGMA foreign_key_check').get()) throw Error('Foreign key check failed');
  } finally { copy.close(); }
  fs.renameSync(pending,target);
  return target;
}
module.exports = { snapshot, directory };
if (require.main === module) snapshot().then(file=>console.log('Verified snapshot',file)).catch(error => { console.error(error); process.exitCode = 1; });
