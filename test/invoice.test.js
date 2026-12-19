const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

const item = (price,qty,hsn,extra={}) => ({id:1,name:'Item',sku:'SKU-1',price,qty,hsn,...extra});
function billed(items,coupon='',id=1) {
  const t=pricing.computeTotals(items,coupon);
  return {id,date:'05/01/2022',customer:'Synthetic customer',status:'completed',items,coupon,subtotal:t.subtotal,discount:t.discount,tax:t.tax,total:t.total};
}
function checkParity(order) {
  const expected=pricing.computeTotals(order.items||[],order.coupon);
  const actual=invoice.computeInvoiceFigures(order);
  for(const key of ['subtotal','discount','tax','cgst','sgst','total']) assert.equal(actual[key],expected[key],key);
  assert.equal(actual.rows.length,expected.lines.length);
  actual.rows.forEach((row,i)=>{
    const line=expected.lines[i];
    assert.equal(row.gstPercent,line.gstPercent);
    assert.equal(row.line,line.gross);
    assert.equal(row.lineTax,line.tax);
    assert.equal(row.discount,line.discount);
    assert.equal(row.taxable,line.taxable);
  });
  assert.equal(Math.round((actual.cgst+actual.sgst)*100),Math.round(actual.tax*100));
  return actual;
}
test('#1002-shaped SAVE10 order exactly matches ₹963.90 checkout',()=>{
  const order=billed([item(1020,1,'1006')],'SAVE10',1002);
  const f=invoice.computeInvoiceFigures(order);
  assert.deepEqual([f.subtotal,f.discount,f.tax,f.total],[1020,102,45.9,963.9]);
});
test('#1004-shaped capped SAVE10 matches ₹2,194.50 checkout',()=>{
  const f=invoice.computeInvoiceFigures(billed([item(1120,2,'1508')],'SAVE10',1004));
  assert.deepEqual([f.subtotal,f.discount,f.tax,f.total],[2240,150,104.5,2194.5]);
});
test('mixed 5% and 12% products without a coupon',()=>{
  const f=invoice.computeInvoiceFigures(billed([item(100,2,'1006'),item(200,1,'0405')],'',1001));
  assert.equal(f.tax,34);
  assert.equal(f.total,434);
  assert.deepEqual(f.rows.map(r=>r.gstPercent),[5,12]);
});
test('18% products without coupon remain correct',()=>{
  const f=invoice.computeInvoiceFigures(billed([item(250,2,'0902')],'',1008));
  assert.equal(f.total,590);
  assert.equal(f.tax,90);
});
test('discount is allocated before mixed-slab tax, not after tax',()=>{
  const f=checkParity(billed([item(200,2,'1006'),item(300,2,'0405')],'SAVE10'));
  assert.equal(f.discount,100);
  assert.deepEqual(f.rows.map(r=>[r.discount,r.taxable,r.lineTax]),[[40,360,18],[60,540,64.8]]);
  assert.equal(f.total,982.8);
});
test('FLAT50 follows subtotal eligibility and proportional tax',()=>{
  const f=checkParity(billed([item(300,1,'1006')],'FLAT50'));
  assert.equal(f.discount,50);
  assert.equal(f.tax,12.5);
  assert.equal(f.total,262.5);
});
test('minimum order boundary, expired and unknown coupons',()=>{
  for(const [price,coupon,discount] of [[499,'SAVE10',0],[500,'SAVE10',50],[299,'FLAT50',0],[3000,'DIWALI20',0],[1000,'UNKNOWN',0]]){
    assert.equal(checkParity(billed([item(price,1,'1006')],coupon)).discount,discount);
  }
});
test('normalizes coupon case and outer whitespace',()=>{
  assert.equal(checkParity(billed([item(1000,1,'1006')],' save10 ')).discount,100);
});
test('wholesale and welcome caps are honored',()=>{
  assert.equal(checkParity(billed([item(5000,1,'0405')],'WHOLESALE15')).discount,400);
  assert.equal(checkParity(billed([item(3000,1,'1006')],'WELCOME')).discount,100);
});
test('explicit GST decimal, percentage, zero and unknown HSN use checkout rules',()=>{
  const f=checkParity(billed([item(100,1,'0902',{gstRate:0}),item(100,1,'0902',{gstRate:0.05}),item(100,1,'1006',{gstRate:12}),item(100,1,'UNKNOWN')]));
  assert.deepEqual(f.rows.map(r=>r.gstPercent),[0,5,12,18]);
  assert.equal(f.tax,35);
});
test('split odd GST paise exactly and preserve checkout rounding',()=>{
  const f=checkParity(billed([item(0.2,1,'1006'),item(26.17,3,'0904')]));
  assert.equal(f.cgst+f.sgst,f.tax);
  const one=invoice.computeInvoiceFigures(billed([item(0.2,1,'1006')]));
  assert.equal(one.cgst,0.01);
  assert.equal(one.sgst,0);
});
test('empty basket stays zero even with a coupon',()=>{
  const f=checkParity(billed([],'WELCOME'));
  assert.deepEqual([f.subtotal,f.discount,f.tax,f.total],[0,0,0,0]);
});
test('numeric string prices and quantities render without throwing',()=>{
  const order=billed([item('1020','1','1006')],'SAVE10');
  assert.match(invoice.render(order),/₹963\.90/);
});
test('matching printed invoice has accurate rate, GST, total and no mismatch banner',()=>{
  const html=invoice.render(billed([item(1020,1,'1006',{name:'Rice <test>'})],'SAVE10',1002));
  assert.match(html,/5%/); assert.match(html,/₹45\.90/); assert.match(html,/₹963\.90/);
  assert.match(html,/Rice &lt;test&gt;/); assert.doesNotMatch(html,/Accountant Reconciliation Notice/);
});
test('genuine stored total mismatch is still reported; computed values are not copied from ledger',()=>{
  const order=billed([item(100,1,'1006')]);
  order.total=999;
  assert.equal(invoice.computeInvoiceFigures(order).total,105);
  assert.match(invoice.render(order),/Accountant Reconciliation Notice/);
});
test('GST audit agrees with independently billed orders and still flags real corruption',()=>{
  const rows=[billed([item(1020,1,'1006')],'SAVE10',1002),billed([item(2240,1,'1508')],'SAVE10',1004),billed([item(100,1,'0405')],'',1007)];
  assert.equal(reports.getGstReconciliation({orders:rows}).mismatchCount,0);
  rows[1].total+=1;
  const result=reports.getGstReconciliation({orders:rows});
  assert.equal(result.mismatchCount,1);
  assert.equal(result.rows.find(r=>r.orderId===1004).matched,false);
});
test('100 seeded mixed carts match checkout and do not mutate input',()=>{
  let seed=20261219;
  const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  const slabs=['1006','0405','0902','1508','unknown'], coupons=['','SAVE10','FLAT50','WELCOME','WHOLESALE15','DIWALI20'];
  for(let i=0;i<100;i++){
    const items=Array.from({length:1+rand(5)},(_,j)=>item((1+rand(100000))/100,1+rand(6),slabs[rand(slabs.length)],{id:j+1}));
    const order=billed(items,coupons[rand(coupons.length)]);
    const snapshot=structuredClone(order);
    checkParity(order);
    assert.deepEqual(order,snapshot);
  }
});
