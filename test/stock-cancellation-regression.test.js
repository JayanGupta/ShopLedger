const {test}=require('node:test');
const a=require('node:assert/strict');
const inventory=require('../lib/inventory');
const orders=require('../lib/orders');
const fixture=()=>JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname,'../data/db.json'),'utf8'));

for(const sku of ['DRY-001','SPC-001']) test('purchase final sellable unit: '+sku,()=>{
  const db=fixture(),p=db.products.find(p=>p.sku===sku),reserved=p.reserved;
  const items=[{id:p.id,qty:1}];
  a.equal(inventory.check(db.products,items).ok,true);
  inventory.reserve(db.products,items);
  a.equal(p.stock,reserved);a.equal(p.reserved,reserved);
  a.equal(inventory.getSellableStock(p),0);
});
for(const [stock,reserved,qty,ok] of [[10,3,7,true],[10,3,8,false],[0,0,1,false],[4,4,1,false],[10,3,2,true]])
test(`availability ${stock}/${reserved}, quantity ${qty}`,()=>{
  const products=[{id:1,name:'Fixture',stock,reserved}],before=structuredClone(products);
  a.equal(inventory.check(products,[{id:1,qty}]).ok,ok);
  a.deepEqual(products,before);
});
test('unknown product remains rejected',()=>a.equal(inventory.check([],[{id:1,qty:1}]).ok,false));

test('pending #1007 restores stock and reverses Khata exactly once',()=>{
  const db=fixture(),order=orders.get(db,1007),before=structuredClone(db);
  const customer=db.customers.find(c=>c.id===order.customerId);
  const billed=customer.totalBilled,balance=customer.balance;
  a.equal(order.status,'pending');
  a.equal(orders.cancel(db,order.id,'Ticket 3').ok,true);
  for(const p of db.products){
    const old=before.products.find(v=>v.id===p.id);
    const returned=order.items.filter(it=>it.id===p.id).reduce((sum,it)=>sum+it.qty,0);
    a.equal(p.stock,old.stock+returned);a.equal(p.reserved,old.reserved);
  }
  a.equal(customer.totalBilled,billed-order.total);
  a.equal(customer.balance,Math.round((balance-order.total)*100)/100);
  a.equal(order.status,'cancelled');a.equal(order.cancelReason,'Ticket 3');
  a.match(order.cancelledAt,/^\d{2}\/\d{2}\/\d{4}$/);
  const cancelled=structuredClone(db);
  a.equal(orders.cancel(db,order.id).ok,false);a.deepEqual(db,cancelled);
});
test('completed cash order remains eligible; no customer debit reversal',()=>{
  const db=fixture(),order=db.orders.find(o=>o.status==='completed'&&o.paymentMode==='cash');
  const customers=structuredClone(db.customers),stocks=db.products.map(p=>p.stock);
  a.equal(orders.cancel(db,order.id).ok,true);
  db.products.forEach((p,i)=>a.equal(p.stock,stocks[i]+order.items.filter(it=>it.id===p.id).reduce((s,it)=>s+it.qty,0)));
  a.deepEqual(db.customers,customers);
});
test('missing order rejected without mutation',()=>{
  const db=fixture(),before=structuredClone(db);
  a.equal(orders.cancel(db,'missing').ok,false);a.deepEqual(db,before);
});
test('already cancelled order rejected without mutation',()=>{
  const db=fixture();db.orders[0].status='cancelled';const before=structuredClone(db);
  a.equal(orders.cancel(db,db.orders[0].id).ok,false);a.deepEqual(db,before);
});
test('release reverses physical deduction, leaves reservations and unrelated products intact',()=>{
  const products=[{id:1,stock:10,reserved:3},{id:2,stock:20,reserved:4}],before=structuredClone(products);
  const items=[{id:1,qty:2}];inventory.reserve(products,items);a.equal(products[0].stock,8);
  inventory.release(products,items);a.deepEqual(products,before);
});
