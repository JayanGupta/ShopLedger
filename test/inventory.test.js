const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');
const product=(id,stock,reserved=0)=>({id,stock,reserved,name:'Product '+id,price:100});
const line=(id,qty)=>({id,qty});
const dbFixture=()=>({products:[product(1,1),product(2,4,3)],orders:[{id:1007,status:'pending',items:[line(1,2),line(2,2)],paymentMode:'cash'}]});
test('last unreserved unit is sellable and can be reserved',()=>{
  const p=[product(1,1)]; assert.equal(inventory.check(p,[line(1,1)]).ok,true);
  inventory.reserve(p,[line(1,1)]);assert.equal(p[0].stock,0);
});
test('exact sellable stock excludes wholesale reservations',()=>{
  const p=[product(1,4,3)]; assert.equal(inventory.check(p,[line(1,1)]).ok,true);
  inventory.reserve(p,[line(1,1)]);assert.equal(p[0].stock,3);
  assert.equal(p[0].reserved,3);assert.equal(inventory.getSellableStock(p[0]),0);
});
test('overselling is rejected before stock changes',()=>{
  const p=[product(1,4,3)], before=structuredClone(p);
  assert.equal(inventory.check(p,[line(1,2)]).ok,false);assert.deepEqual(p,before);
});
test('zero sellable units cannot be sold',()=>{
  assert.equal(inventory.check([product(1,3,3)],[line(1,1)]).ok,false);
});
test('repeated SKU lines are checked as one aggregate, including string ID',()=>{
  const p=[product(1,5,1)], before=structuredClone(p);
  assert.equal(inventory.check(p,[line(1,3),line('1',2)]).ok,false);
  assert.deepEqual(p,before);
  assert.equal(inventory.check(p,[line(1,2),line('1','2')]).ok,true);
});
test('reservation failure is atomic even when called directly',()=>{
  const p=[product(1,10),product(2,1)],before=structuredClone(p);
  assert.equal(inventory.reserve(p,[line(1,2),line(2,2)]).ok,false);
  assert.deepEqual(p,before);
});
test('valid aggregate reservation deducts precisely once per SKU',()=>{
  const p=[product(1,5,1),product(2,2,1)];
  assert.equal(inventory.reserve(p,[line(1,2),line('1',2),line(2,1)]).ok,true);
  assert.deepEqual(p.map(x=>[x.stock,x.reserved]),[[1,1],[1,1]]);
});
test('unknown products fail without modifying inventory',()=>{
  const p=[product(1,5)],before=structuredClone(p);
  assert.equal(inventory.check(p,[line(1,1),line(99,1)]).ok,false);
  assert.deepEqual(p,before);
});
test('invalid and unsafe line quantities are rejected without mutation',()=>{
  for(const qty of [0,-1,1.25,NaN,Infinity,'','two','1e0',true,[],1e30]){
    const p=[product(1,5)],before=structuredClone(p);
    assert.equal(inventory.check(p,[line(1,qty)]).ok,false,String(qty));
    assert.deepEqual(p,before);
  }
});
test('pending cancellation restores physical and sellable stock, not reservations',()=>{
  const db=dbFixture();
  const r=orders.cancel(db,1007,'Test cancellation');
  assert.equal(r.ok,true);
  assert.equal(r.order.status,'cancelled');
  assert.equal(r.order.cancelReason,'Test cancellation');
  assert.match(r.order.cancelledAt,/^\d{2}\/\d{2}\/\d{4}$/);
  assert.deepEqual(db.products.map(p=>[p.stock,p.reserved,inventory.getSellableStock(p)]),[[3,0,3],[6,3,3]]);
});
test('cancelled order cannot restore stock twice',()=>{
  const db=dbFixture();
  assert.equal(orders.cancel(db,1007).ok,true);
  const before=structuredClone(db);
  assert.equal(orders.cancel(db,1007).ok,false);
  assert.deepEqual(db,before);
});
test('legacy productId-only lines restore physical stock',()=>{
  const p=[product(1,4,3)];
  inventory.release(p,[{productId:1,qty:'2'}]);
  assert.deepEqual(p.map(x=>[x.stock,x.reserved]),[[6,3]]);
});
test('duplicate cancellation lines restore aggregate quantities',()=>{
  const p=[product(1,1)];
  assert.equal(inventory.release(p,[line(1,2),line('1',3)]).ok,true);
  assert.equal(p[0].stock,6);
});
test('unknown product in cancellation fails atomically instead of losing stock',()=>{
  const db=dbFixture();
  db.orders[0].items.push(line(999,1));
  const before=structuredClone(db);
  assert.equal(orders.cancel(db,1007).ok,false);
  assert.deepEqual(db,before);
});
test('invalid historical quantity cannot partially cancel an order',()=>{
  const db=dbFixture();db.orders[0].items.push(line(2,-3));
  const before=structuredClone(db);
  assert.equal(orders.cancel(db,1007).ok,false);
  assert.deepEqual(db,before);
});
test('nonexistent order is rejected without mutation',()=>{
  const db=dbFixture(),before=structuredClone(db);
  assert.equal(orders.cancel(db,99999).ok,false);
  assert.deepEqual(db,before);
});
test('Khata reversal happens once with restoration',()=>{
  const db=dbFixture();
  db.customers=[{id:5,openingBalance:0,totalBilled:400,totalSettled:100,balance:300}];
  Object.assign(db.orders[0],{paymentMode:'khata',customerId:5,total:200});
  assert.equal(orders.cancel(db,1007).ok,true);
  assert.equal(db.customers[0].totalBilled,200);
  assert.equal(db.customers[0].balance,100);
  assert.equal(db.products[0].stock,3);
  const before=structuredClone(db);
  assert.equal(orders.cancel(db,1007).ok,false);assert.deepEqual(db,before);
});
test('100 seeded valid reserve/release round trips preserve physical and held stock',()=>{
  let seed=19022026;
  const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
  for(let i=0;i<100;i++){
    const sellable=1+rand(20), held=rand(10);
    const products=[product(1,sellable+held,held)];
    const quantity=1+rand(sellable);
    const before=structuredClone(products);
    const cart=quantity>1?[line(1,1),line('1',quantity-1)]:[line(1,quantity)];
    assert.equal(inventory.check(products,cart).ok,true,'case '+i);
    assert.equal(inventory.reserve(products,cart).ok,true);
    assert.equal(inventory.getSellableStock(products[0]),sellable-quantity);
    assert.equal(inventory.release(products,cart).ok,true);
    assert.deepEqual(products,before);
  }
});
test('100 seeded aggregate oversells are rejected atomically',()=>{
  let seed=90919;
  for(let i=0;i<100;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const n=2+seed%40;
    const p=[product(1,n+3,3)], before=structuredClone(p);
    const cart=[line(1,n-1),line('1',2)];
    assert.equal(inventory.check(p,cart).ok,false);
    assert.equal(inventory.reserve(p,cart).ok,false);
    assert.deepEqual(p,before);
  }
});
