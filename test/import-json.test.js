const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {importJson} = require('../scripts/import-json');
const connection = require('../repositories/connection');

test('explicit import backs up exact bytes and never overwrites SQLite or silently seeds demo data', t=>{
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'sl-import-'));
  t.after(()=>{connection.close();fs.rmSync(dir,{recursive:true});});
  process.env.NODE_ENV='development';
  process.env.SHOPLEDGER_DIR=dir;
  const source = path.join(dir,'db.json');
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname,'../data/demo.json')));
  seed.products[0].stock=47;
  fs.writeFileSync(source,JSON.stringify(seed));
  assert.throws(connection.open,/import/);
  assert.equal(fs.existsSync(path.join(dir,'shop.sqlite')),false);
  const result=importJson(source,dir);
  assert.deepEqual(fs.readFileSync(source),fs.readFileSync(path.join(dir,'backups',result.backup)));
  assert.equal(require('../repositories/shop').read().products[0].stock,47);
  assert.throws(()=>importJson(source,dir),/already/);
  seed.customers[0].balance=1;
  fs.writeFileSync(source,JSON.stringify(seed));
  const failed=path.join(dir,'failed');
  assert.throws(()=>importJson(source,failed),/mismatch/);
  assert.equal(fs.existsSync(path.join(failed,'shop.sqlite')),false);
});
