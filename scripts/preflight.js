'use strict';
const path = require('node:path');
const { privateDirectory } = require('../repositories/location');
const { DatabaseSync } = require('node:sqlite');
const { settings } = require('../services/oidc');
const { run } = require('./maintenance');

// Only emit fixed labels. Errors from the environment, URLs and SQLite may contain secrets.
async function check(env = process.env) {
  const failures = [];
  if (env.NODE_ENV !== 'production') failures.push('production_mode');
  const port = env.PORT ?? '3000';
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port)>65535) failures.push('port');
  if (env.SHOPLEDGER_USERS) failures.push('legacy_basic_accounts');
  let provider;
  try { provider = settings({...env,NODE_ENV:'production'}); }
  catch { failures.push('oidc_configuration'); }

  const dir = env.SHOPLEDGER_DIR;
  let recovery;
  let valid = false;
  try { valid = privateDirectory(dir); } catch { /* Missing or inaccessible directory. */ }
  if (!valid) failures.push('private_absolute_data_directory');
  else {
    try {
      recovery = await run(dir,false,env.SHOPLEDGER_BACKUP_MAX_HOURS);
    } catch { failures.push('database_or_backup'); }
    if (provider && recovery) {
      const db = new DatabaseSync(path.join(dir,'shop.sqlite'), {readOnly:true});
      try {
        const user = db.prepare('SELECT active FROM users WHERE subject=?');
        const available = [...provider.operators.values()].some(op => user.get(op.name)?.active !== 0);
        if (!available) failures.push('all_operators_disabled');
      } finally { db.close(); }
    }
  }
  return {event:'offline_preflight', ok:failures.length===0, failures, recovery};
}
module.exports = { check };
if (require.main === module) {
  check().then(result => {
    console.log(JSON.stringify(result));
    if (!result.ok) process.exitCode = 1;
  }).catch(() => {
    console.error('Offline preflight could not complete');
    process.exitCode = 1;
  });
}
