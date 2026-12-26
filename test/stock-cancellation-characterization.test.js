const {test}=require('node:test');
const a=require('node:assert/strict');
const inventory=require('../lib/inventory');
const orders=require('../lib/orders');
const fixture=()=>JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname,'../data/db.json'),'utf8'));
for(const sku of ['DRY-001','SPC-001']) test('corrected final unit accepted: '+sku,()=>{
  const db=fixture(),p=db.products.find(p=>p.sku===sku);
  a.equal(inventory.getSellableStock(p),1);
  a.equal(inventory.check(db.products,[{id:p.id,qty:1}]).ok,true);
});
test('corrected cancellation restores physical stock',()=>{
  const db=fixture(),before=structuredClone(db.products);
  a.equal(orders.cancel(db,1007).ok,true);
  a.equal(orders.get(db,1007).status,'cancelled');
  for(const p of db.products) {
    const old=before.find(v=>v.id===p.id);
    const qty=orders.get(db,1007).items.filter(it=>it.id===p.id).reduce((sum,it)=>sum+it.qty,0);
    a.equal(p.stock,old.stock+qty);a.equal(p.reserved,old.reserved);
  }
});
