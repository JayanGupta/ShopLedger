'use strict';
// Compare the migrated shop to a specific pre-migration SQLite backup before reopening writes.
const { DatabaseSync } = require('node:sqlite');
const assert = require('node:assert/strict');
const path = require('node:path');
const rows = require('../lib/records');
const source = new DatabaseSync(process.argv[2],{readOnly:true});
const target = new DatabaseSync(path.join(process.env.SHOPLEDGER_DIR || path.join(__dirname,'../runtime'),'shop.sqlite'),{readOnly:true});
try {
  assert.equal(target.prepare('PRAGMA user_version').get().user_version,2);
  assert.equal(target.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.deepEqual(target.prepare('PRAGMA foreign_key_check').all(),[]);
  for (const table of ['products','customers','orders','settlements']) {
    const actual = rows[table](target).sort((a,b)=>a.id-b.id);
    const original = source.prepare('SELECT body FROM '+table+' ORDER BY id').all().map(r=>JSON.parse(r.body));
    assert.equal(actual.length,original.length);
    for (const [index,expected] of original.entries()) {
      for (const [key,value] of Object.entries(expected)) {
        assert.deepEqual(actual[index][key],value,table+' '+expected.id+' '+key);
      }
    }
    console.log(table,actual.length,'matched');
  }
  assert.deepEqual(rows.events(target),source.prepare('SELECT body FROM audit ORDER BY id DESC').all().map(r=>JSON.parse(r.body)));
  assert.deepEqual(target.prepare('SELECT id,next_order_id nextOrderId,next_settlement_id nextSettlementId FROM counters').get(),
    source.prepare('SELECT * FROM counters').get());
  assert.deepEqual(target.prepare(`SELECT u.subject actor,operation_id token,request_digest digest,response_status status,response
    FROM operations JOIN users u ON u.id=actor_id ORDER BY actor,token`).all(),
    source.prepare('SELECT * FROM operations ORDER BY actor,token').all());
  assert.deepEqual(target.prepare(`SELECT p.id FROM products p LEFT JOIN stock_movements s ON p.id=s.product_id
    GROUP BY p.id HAVING sum(s.signed_qty) IS NOT p.stock`).all(),[]);
  assert.deepEqual(target.prepare(`SELECT o.id FROM orders o LEFT JOIN order_lines l ON o.id=l.order_id
    LEFT JOIN invoices i ON i.order_id=o.id GROUP BY o.id HAVING sum(l.price_paise*l.qty) IS NOT o.subtotal_paise
    OR sum(l.discount_paise) IS NOT o.discount_paise OR sum(l.tax_paise) IS NOT o.tax_paise
    OR i.cgst_paise+i.sgst_paise IS NOT o.tax_paise`).all(),[]);
  console.log('Matched audit history, operation replay, counters, invoice and inventory totals. Integrity OK.');
} finally { source.close(); target.close(); }
