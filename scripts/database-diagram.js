'use strict';
// Render actual SQLite column names, keys and relationships without external tools.
const { DatabaseSync } = require('node:sqlite');
const fs = require('node:fs');
const path = require('node:path');
const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync(path.join(__dirname,'../lib/schema.sql'),'utf8'));

const palette = ['#00685e','#234d87','#804225','#57407f'];
const names = [
  ['products','order_lines','orders','customers'],
  ['stock_movements','invoices','cancellations','settlements'],
  ['users','operations','audit_events','ledger_entries']
];
const colors = [[0,1,1,2],[0,1,1,2],[3,3,3,2]];
const x = i => 32+i*384;
const y = i => [128,513,966][i];
const out = [`<svg xmlns="http://www.w3.org/2000/svg" width="1560" height="1350" viewBox="0 0 1560 1350" role="img" aria-labelledby="title desc">
<title id="title">ShopLedger • SQLite schema v2</title>
<desc id="desc">Thirteen tables and one derived balance view. Each foreign key names its referenced table. Arrows highlight the main relationships from child to parent.</desc>
<style>
text{font:15px Arial,sans-serif;fill:#1c3445}.title{font-size:31px;font-weight:bold}.head{font-size:19px;font-weight:bold;fill:white}.key{font-size:13px;font-weight:bold}.ref{font-size:13px;fill:#52667b}.rule{stroke:#58768d;stroke-width:2;fill:none;marker-end:url(#arrow)}
</style>
<defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#58768d"/></marker></defs>
<rect width="1560" height="1350" fill="#f1f5f8"/>
<text x="32" y="46" class="title">ShopLedger / Database relationships</text>
<text x="32" y="79">SQLite  ·  Version 2     /     PK  Primary key     FK  Foreign key     U  Unique     ?  Nullable     /     Arrows show selected child-to-parent links. All references appear beside the fields.</text>
<text x="1528" y="45" text-anchor="end" class="key">13 TABLES    /    1 VIEW</text>`];

const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r=>r.name);
const drawn = [];
function card(name,left,top,color) {
  const fields = db.prepare('PRAGMA table_info('+name+')').all();
  const refs = db.prepare('PRAGMA foreign_key_list('+name+')').all();
  const unique = db.prepare('PRAGMA index_list('+name+')').all().filter(i=>i.unique && !i.partial && i.origin==='u')
    .map(i=>db.prepare('PRAGMA index_info('+i.name+')').all()).filter(f=>f.length===1).map(f=>f[0].name);
  if (!fields.length) throw Error(name);
  drawn.push(name);
  const h = 62 + fields.length*23;
  out.push(`<g transform="translate(${left},${top})">
    <rect width="344" height="${h}" rx="10" fill="white" stroke="#cbd8e1"/>
    <path d="M10 0H334Q344 0 344 10V43H0V10Q0 0 10 0" fill="${color}"/>
    <text class="head" x="16" y="28">${name}</text>`);
  fields.forEach((f,i) => {
    const ref = refs.find(r=>r.from===f.name);
    const tag = [f.pk?'PK':'', ref?'FK':'',unique.includes(f.name)?'U':''].filter(Boolean).join(' ');
    const yy = 66 + 23*i;
    const type = ref ? '→ '+ref.table : f.type.toLowerCase();
    out.push(`<text class="key" x="13" y="${yy}" style="fill:${color}">${tag}</text>
      <text x="65" y="${yy}">${f.name}${!f.notnull && !f.pk?' ?':''}</text>
      <text x="331" y="${yy}" text-anchor="end" class="ref">${type}</text>`);
  });
  out.push('</g>');
}
names.forEach((row,i)=>row.forEach((name,j)=>card(name,x(j),y(i),palette[colors[i][j]])));
card('counters',32,1145,palette[3]);
if (tables.length!==drawn.length || tables.some(n=>!drawn.includes(n))) throw Error('Update the diagram layout');
for (const line of [
  'M416 190H376', 'M760 190H800', 'M1144 190H1184',
  'M205 513V443','M376 574H395V475H900V443',
  'M690 513V486H955V443','M1040 513V443',
  'M1350 513V328','M1350 966V759',
  'M416 1028H376','M800 1028H780V954H310V966',
  'M1184 1049H1164V462H1080V443'
]) out.push('<path class="rule" d="'+line+'"/>');
out.push(`<g transform="translate(800,722)">
<rect width="344" height="146" rx="10" fill="#fff3e7" stroke="#a96136" stroke-dasharray="5 4"/>
<text x="16" y="29" style="font-size:18px;font-weight:bold">account_balances · VIEW</text>
<text x="16" y="57">customers + ledger_entries</text>
<text x="16" y="85">Opening + billed − settled</text>
<text x="16" y="113">Balance = sum of signed_paise</text></g>
<path class="rule" d="M1100 868V893H1230V966"/>
<text x="416" y="1288" class="key">ACCOUNTING</text>
<text x="416" y="1315">Money uses integer paise. GST rates use basis points. Historical inventory starts at the cutover count.</text>
</svg>`);
fs.writeFileSync(path.join(__dirname,'../docs/database.svg'),out.join('\n'));
db.close();
