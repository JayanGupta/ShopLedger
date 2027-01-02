const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {execFileSync} = require('node:child_process');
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

const legacy = 'legacy-12345678-1234-4234-8234-123456789abc.json';
const privatePaths = [
  'private-shop/backups/' + legacy,
  'sites/shop/backups/records.json',
  'sites/shop/backup/records.csv',
  legacy,
  'exports/archive/' + legacy
];
const ordinaryPaths = ['docs/backups.md','src/backup-tools/example.json','exports/legacy.json'];

test('index guard rejects nested backups and relocated imports',()=>{
  for (const file of privatePaths) assert.equal(checkFile(file,''),'private data path',file);
  for (const file of ordinaryPaths) assert.equal(checkFile(file,''),undefined,file);
});

test('Git ignores backup paths under custom shop directories', {skip:!fs.existsSync('.git')},()=>{
  const ignored = execFileSync('git',['check-ignore','--no-index','--stdin'],{
    input:[...privatePaths,...ordinaryPaths,'runtime/shop.sqlite'].join('\n')+'\n',encoding:'utf8'
  });
  assert.deepEqual(ignored.trim().split(/\r?\n/),[...privatePaths,'runtime/shop.sqlite']);
});

test('Git index excludes private shop files', {skip:!fs.existsSync('.git')},checkIndex);
