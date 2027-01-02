const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {checkFile,checkIndex} = require('../scripts/check-private-data');

test('private records and credential literals are rejected without printing values',()=>{
  for (const file of ['data/db.json','runtime/shop.sqlite','copy.sqlite-wal','backup/shop.json',
    '.env.production','logs/requests.jsonl','data/records.csv','test.key']) {
    assert.equal(checkFile(file,''),'private data path');
  }
  assert.equal(checkFile('config.js',"adminKey: 'placeholder'"),'literal credential');
  assert.equal(checkFile('config.js','adminKey: process.env.SHOPLEDGER_ADMIN_KEY'),undefined);
  const demo = JSON.parse(JSON.stringify(require('../data/demo.json')));
  demo.customers[0].phone='test';
  assert.equal(checkFile('data/demo.json', JSON.stringify(demo)),'unexpected demo records');
});

test('Git index excludes private shop files', {skip:!fs.existsSync('.git')},checkIndex);
