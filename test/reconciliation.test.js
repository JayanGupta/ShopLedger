const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const connection = require('../repositories/connection');
const reports = require('../services/reports');

test('frozen rate checks catch consistent wrong totals and round after discounts',()=>{
  const check = (gross,discount,tax,cgst,sgst) => require('../lib/reports').getGstReconciliation({orders:[{
    items:[{}],subtotal:gross,discount,tax,total:gross-discount+tax,
    invoiceTotals:{cgst,sgst,lines:[{gross,discount,tax,gstPercent:5}]}
  }]}).rows[0];
  assert.equal(check(100,0,4,2,2).rateMismatch,true);
  assert.equal(check(100,0,4,2,2).matched,false);
  assert.equal(check(100,20,4,2,2).matched,true);
});

test('dashboard, audit and maintenance flag line drift, bad splits and absent invoices', t => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(),'sl-recon-'));
  process.env.SHOPLEDGER_DIR = dir;
  process.env.NODE_ENV = 'test';
  t.after(()=>{connection.close();fs.rmSync(dir,{recursive:true});});
  const db = connection.open();
  for (const id of [1,2,3,4]) {
    db.prepare("INSERT INTO orders VALUES(?,NULL,'Test','cash','completed','20260101',NULL,10000,0,500,10500)").run(id);
    db.prepare("INSERT INTO order_lines(order_id,line_no,product_id,name,qty,price_paise,discount_paise,rate_bps,tax_paise) VALUES(?,1,1,'Test',1,10000,0,500,?)").run(id,id===1?400:500);
    if (id!==3) db.prepare("INSERT INTO invoices(order_id,invoice_number,shop_name,coupon_code,cgst_paise,sgst_paise,provenance) VALUES(?,?,'Test','',?,?,'imported')")
      .run(id,'T'+id,id===2?300:250,id===2?200:250);
  }
  const report = reports.reconcile();
  assert.equal(report.totalChecked,4);
  assert.equal(report.rows[0].invoiceTax,4);
  assert.equal(report.rows[0].delta,-1);
  assert.equal(report.rows[2].missingInvoice,true);
  assert.deepEqual(report.rows.map(r=>r.matched),[false,false,false,true]);
  assert.equal(reports.dashboard().summary.reconciliationMismatchCount,3);
  assert.deepEqual(reports.dashboard().summary,
    require('../lib/reports').getDashboardSummary(require('../repositories/shop').read()));
  assert.throws(()=>require('../scripts/maintenance').inspect(path.join(dir,'shop.sqlite')), /"invoice":3/);
});
