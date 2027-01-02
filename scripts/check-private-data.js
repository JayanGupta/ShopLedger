'use strict';
const {execFileSync} = require('node:child_process');

function checkFile(file, content) {
  if (/(?:^|\/)(?:backups?\/|legacy-[^/]*\.json$)/i.test(file)) return 'private data path';
  if (/^runtime\/|^data\/(?!demo\.json$)|(?:^|\/)(?:\.env[^/]*|shop\.json|db\.json)$|\.(?:sqlite3?(?:[-.].*)?|db|bak|jsonl|pfx|p12|key)$/i.test(file))
    return 'private data path';
  if (/-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/.test(content)) return 'private key material';
  if (!/^(?:test|browser)\//.test(file) &&
      /\b(?:adminKey|SHOPLEDGER_ADMIN_KEY|SHOPLEDGER_OIDC_CLIENT_SECRET)\s*[:=]\s*['"][^'"]+['"]/.test(content))
    return 'literal credential';
  if (file === 'data/demo.json') {
    const demo = JSON.parse(content);
    if (['orders','settlements','auditLog'].some(k=>!Array.isArray(demo[k]) || demo[k].length) ||
        demo.customers.length !== 1 || demo.customers.some(c=>c.name!=='Demo Customer' ||
          Object.keys(c).some(k=>!['id','name','creditLimit','openingBalance','totalBilled','totalSettled','balance'].includes(k)) ||
          c.balance || c.totalBilled || c.totalSettled || c.openingBalance))
      return 'unexpected demo records';
  }
}

function checkIndex() {
  const index = execFileSync('git',['ls-files','--stage','-z'],{encoding:'utf8'});
  const entries = index.split('\0').filter(Boolean).map(line=>{
    const tab = line.indexOf('\t');
    return {hash:line.slice(0,tab).split(' ')[1],file:line.slice(tab+1)};
  });
  if (!entries.some(e=>e.file==='data/demo.json')) throw Error('Missing demo fixture');
  // Request by object ID so unusual filenames cannot change the batch protocol.
  const blobs = execFileSync('git',['cat-file','--batch'],{
    input:entries.map(e=>e.hash+'\n').join(''),maxBuffer:32*1024*1024
  });
  let offset = 0;
  for (const {hash,file} of entries) {
    const end = blobs.indexOf(10,offset);
    const [id,type,size] = blobs.toString('ascii',offset,end).split(' ');
    if (id!==hash || type!=='blob') throw Error('Invalid index entry');
    offset = end+1;
    let reason;
    try { reason = checkFile(file,blobs.toString('utf8',offset,offset+Number(size))); }
    catch { throw Error('Cannot validate indexed file: '+file); }
    offset += Number(size)+1;
    if (reason) throw Error(reason+' in '+file);
  }
}

module.exports = {checkFile,checkIndex};
if (require.main === module) {
  checkIndex();
  console.log('Tracked data and credential checks passed');
}
