'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const connection = require('../repositories/connection');
const {check} = require('../scripts/preflight');
const {snapshot} = require('../scripts/backup');

test('offline preflight rejects missing configuration and discloses no secret values', async () => {
  const result = await check({PORT:'65536', SHOPLEDGER_USERS:'PRIVATE',
    SHOPLEDGER_DIR:path.resolve('public'),SHOPLEDGER_OIDC_CLIENT_SECRET:'PRIVATE'});
  assert.equal(result.ok,false);
  assert.deepEqual(result.failures, ['production_mode','port','legacy_basic_accounts',
    'oidc_configuration','private_absolute_data_directory']);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE/);
});

test('offline preflight requires recoverable data and an enabled mapping without provisioning users',async t=>{
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'sl-preflight-'));
  t.after(()=>{connection.close();fs.rmSync(dir,{recursive:true});});
  const env = {
    NODE_ENV:'production',SHOPLEDGER_DIR:dir,SHOPLEDGER_ORIGIN:'https://pos.example.test',
    SHOPLEDGER_OIDC_ISSUER:'https://issuer.example.test',SHOPLEDGER_OIDC_CLIENT_ID:'app',
    SHOPLEDGER_OIDC_CLIENT_SECRET:'PRIVATE',
    SHOPLEDGER_OIDC_OPERATORS:JSON.stringify([{name:'local-review',sub:'PRIVATE',role:'manager'}])
  };
  assert.deepEqual((await check(env)).failures,['database_or_backup']);
  assert.deepEqual(fs.readdirSync(dir),[]);
  process.env.NODE_ENV='test';
  process.env.SHOPLEDGER_DIR=dir;
  const db = connection.open();
  assert.equal((await check(env)).ok,false);
  await snapshot(dir);
  const result = await check(env);
  assert.equal(result.ok,true);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE|local-review/);
  assert.equal(db.prepare('SELECT count(*) n FROM users').get().n,0);
  db.exec("INSERT INTO users(subject,role,active) VALUES('local-review','manager',0)");
  assert.deepEqual((await check(env)).failures,['all_operators_disabled']);
  assert.equal((await check({...env,SHOPLEDGER_BACKUP_MAX_HOURS:'0'})).ok,false);
});
