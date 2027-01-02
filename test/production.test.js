'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const connection = require('../repositories/connection');

test('production never creates a shop from stale import data', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'shop-start-'));
  t.after(() => {
    connection.close();
    fs.rmSync(dir,{recursive:true});
  });
  process.env.SHOPLEDGER_DIR = dir;
  process.env.NODE_ENV = 'production';
  fs.copyFileSync(path.join(__dirname,'../data/demo.json'),path.join(dir,'shop.json'));
  assert.throws(connection.open);
  assert.deepEqual(fs.readdirSync(dir), ['shop.json']);
  fs.writeFileSync(path.join(dir,'shop.sqlite'),'');
  assert.throws(connection.open,/prepared/);
  process.env.NODE_ENV = 'test';
  const seed = JSON.parse(fs.readFileSync(path.join(dir,'shop.json')));
  seed.customers[0].balance = 100;
  fs.writeFileSync(path.join(dir,'shop.json'),JSON.stringify(seed));
  assert.throws(connection.open,/Imported account mismatch/);
  const probe = new (require('node:sqlite').DatabaseSync)(path.join(dir,'shop.sqlite'),{readOnly:true});
  assert.equal(probe.prepare('PRAGMA user_version').get().user_version,0);
  probe.close();

  seed.customers[0].balance = 0;
  fs.writeFileSync(path.join(dir,'shop.json'),JSON.stringify(seed));
  connection.open().exec('DROP TRIGGER apply_movement');
  connection.close();
  process.env.NODE_ENV = 'production';
  assert.throws(connection.open,/prepared/);
  assert.throws(() => require('../scripts/maintenance').inspect(path.join(dir,'shop.sqlite')),/prepared/);

});
