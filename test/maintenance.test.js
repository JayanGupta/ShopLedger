const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {run} = require('../scripts/maintenance');
const connection = require('../repositories/connection');

test('maintenance verifies recovery, detects stale backups and stock drift without repair', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'sl-drill-'));
  process.env.SHOPLEDGER_DIR = dir;
  process.env.NODE_ENV = 'test';
  t.after(()=>{connection.close();fs.rmSync(dir,{recursive:true});});
  const db = connection.open();
  const result = await run(dir,true);
  assert.equal(result.live.stock,0);
  assert.ok(result.restoreMs>=0);
  assert.ok(!fs.readdirSync(dir).some(name=>name.startsWith('restore-')));
  const folder = path.join(dir,'backups');
  const file = fs.readdirSync(folder).find(name=>name.endsWith('.sqlite'));
  fs.renameSync(path.join(folder,file),path.join(folder,'1000000000000'+file.slice(13)));
  await assert.rejects(run(dir),/age/);
  db.exec('UPDATE products SET stock=stock+1');
  await assert.rejects(run(dir,true),/stock":1/);
  assert.equal(db.prepare('SELECT stock FROM products').get().stock,21);
});
