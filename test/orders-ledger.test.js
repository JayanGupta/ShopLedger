const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function orderDb() {
  return { orders: [
    {id: 1001, date: '28/12/2021', customer: 'Walk-in'},
    {id: 1004, date: '30/01/2022', customer: 'Asha', status: 'pending', coupon: 'SAVE10'},
    {id: 1008, date: '15/03/2022', customer: 'Meera Joshi', status: 'completed'},
    {id: 1007, date: '04/03/2022', customer: 'Meera Joshi', status: 'cancelled'},
    {id: 1002, date: '01/01/2022', customer: 'Asha', status: 'completed'},
    {id: 1006, date: '01/02/2022', customer: 'Ravi'}
  ] };
}

function khataDb() {
  return {
    customers: [{id: 7, name: 'Meera Joshi', openingBalance: 450, totalBilled: 1982.01,
      totalSettled: 1200, creditLimit: 5000, balance: 1232.01}],
    settlements: [], nextSettlementId: 501
  };
}
const ids = rows => rows.map(o => o.id);

test('calendar ordering is newest-first across months and years', () => {
  const db = orderDb();
  const before = structuredClone(db);
  assert.deepEqual(ids(orders.list(db)), [1008,1007,1006,1004,1002,1001]);
  assert.deepEqual(db, before);
});
test('ISO January bounds are inclusive and exclude other months', () => {
  assert.deepEqual(ids(orders.list(orderDb(), {from:'2022-01-01',to:'2022-01-31'})), [1004,1002]);
});
test('day-first range crosses the year boundary', () => {
  assert.deepEqual(ids(orders.list(orderDb(), {from:'28/12/2021',to:'01/01/2022'})), [1002,1001]);
});
test('one-sided range and exact day are inclusive', () => {
  assert.deepEqual(ids(orders.list(orderDb(), {from:'2022-03-04'})), [1008,1007]);
  assert.deepEqual(ids(orders.list(orderDb(), {to:'2021-12-28'})), [1001]);
  assert.deepEqual(ids(orders.list(orderDb(), {from:'2022-01-30',to:'30/01/2022'})), [1004]);
});
test('range filters compose with search and status', () => {
  assert.deepEqual(ids(orders.list(orderDb(), {from:'2022-01-01',to:'2022-03-31',search:'meera',status:'completed'})), [1008]);
  assert.deepEqual(ids(orders.list(orderDb(), {search:'SAVE10',status:'pending'})), [1004]);
});
test('equal dates break ties by newest order ID', () => {
  assert.deepEqual(ids(orders.list({orders:[
    {id:9,date:'01/02/2022'},{id:8,date:'2022-02-01'},{id:10,date:'01/02/2022'}
  ]})), [10,9,8]);
});
test('normalization accepts both date formats, trimming and valid leap days', () => {
  assert.equal(dates.normalizeDateKey(' 29/02/2024 '), '2024-02-29');
  assert.equal(dates.normalizeDateKey('2024-02-29'), '2024-02-29');
  assert.equal(dates.normalizeDateKey('2/1/2022'), '2022-01-02');
});
test('malformed or impossible dates do not produce comparison keys', () => {
  for (const bad of ['31/02/2022','2023-02-29','29/02/1900','2022-13-01','2022-00-05','garbage','',null]) {
    assert.equal(dates.normalizeDateKey(bad), '', String(bad));
  }
  assert.equal(dates.normalizeDateKey('29/02/2000'), '2000-02-29');
});
test('invalid filter and reversed range fail closed', () => {
  for (const filters of [{from:'nonsense'},{to:'2022-02-31'},{from:'2022-03-01',to:'2022-01-01'}]) {
    assert.deepEqual(orders.list(orderDb(), filters), []);
  }
});
test('orders with invalid dates sort last and are excluded from active ranges', () => {
  const db = {orders:[{id:1,date:'bad'},{id:2,date:'01/01/2022'},{id:3,date:null}]};
  assert.deepEqual(ids(orders.list(db)), [2,3,1]);
  assert.deepEqual(ids(orders.list(db,{to:'2022-01-01'})), [2]);
});
test('fiscal year rolls over on April 1 in both formats', () => {
  assert.equal(dates.getFiscalYear('31/03/2022'),'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'),'FY22-23');
  assert.equal(dates.getFiscalYear('2022-01-01'),'FY21-22');
  assert.equal(dates.getFiscalYear('invalid'),'FY21-22');
  assert.match(dates.today(), /^\d{2}\/\d{2}\/\d{4}$/);
});
test('Meera text payment updates totals and balance without string concatenation', () => {
  const db = khataDb();
  const result = ledger.recordSettlement(db,'7','500','cash','receipt');
  assert.equal(result.ok,true);
  assert.equal(result.customer.totalSettled,1700);
  assert.equal(result.customer.balance,732.01);
  assert.equal(ledger.listCustomers(db)[0].balance,732.01);
  assert.equal(result.settlement.amount,500);
  assert.equal(result.settlement.id,501);
  assert.equal(result.settlement.note,'receipt');
  assert.equal(db.settlements.length,1);
  assert.equal(db.nextSettlementId,502);
});
test('numeric payment is identical to string payment', () => {
  const db = khataDb();
  assert.equal(ledger.recordSettlement(db,7,500).customer.balance,732.01);
});
test('existing numeric strings and missing totals are safely interpreted', () => {
  const db = khataDb();
  Object.assign(db.customers[0],{openingBalance:'450',totalBilled:'1982.01',totalSettled:'1200'});
  assert.equal(ledger.listCustomers(db)[0].balance,1232.01);
  assert.equal(ledger.recordSettlement(db,7,'500').customer.balance,732.01);
  delete db.customers[0].totalSettled;
  assert.equal(ledger.recordSettlement(db,7,'25').customer.totalSettled,25);
});
test('multiple fractional payments round consistently to currency precision', () => {
  const db = khataDb();
  ledger.recordSettlement(db,7,'0.10');
  const r = ledger.recordSettlement(db,7,0.2);
  assert.equal(r.customer.totalSettled,1200.3);
  assert.equal(r.customer.balance,1231.71);
  assert.deepEqual(db.settlements.map(e=>e.amount),[0.2,0.1]);
});
test('payment precision is consistent between stored amount and ledger', () => {
  const db = khataDb();
  const r = ledger.recordSettlement(db,7,'10.005');
  assert.equal(r.settlement.amount,10.01);
  assert.equal(r.customer.totalSettled,1210.01);
  assert.equal(r.customer.balance,1222);
});
test('full settlement is accepted and yields a zero balance', () => {
  const db = khataDb();
  assert.equal(ledger.recordSettlement(db,7,'1232.01').customer.balance,0);
});
test('overpayments stay representable as customer credit', () => {
  const db = khataDb();
  assert.equal(ledger.recordSettlement(db,7,1300).customer.balance,-67.99);
});
test('all invalid payments are rejected without mutating any state', () => {
  for (const bad of [undefined,null,'','  ',0,'0',-1,'-0.01','500oops','0x10',NaN,Infinity,'Infinity',true,[],[500],{},'0.001',1e30]) {
    const db = khataDb(), before = structuredClone(db);
    assert.equal(ledger.recordSettlement(db,7,bad).ok,false,String(bad));
    assert.deepEqual(db,before,String(bad));
  }
});
test('unknown customer cannot create a settlement', () => {
  const db = khataDb(), before = structuredClone(db);
  assert.equal(ledger.recordSettlement(db,999,'500').ok,false);
  assert.deepEqual(db,before);
});
test('a subsequent Khata charge and reversal preserve numeric totals', () => {
  const db = khataDb();
  Object.assign(db.customers[0],{openingBalance:'450',totalBilled:'1982.01',totalSettled:'1200'});
  assert.equal(ledger.recordSettlement(db,7,'500').ok,true);
  assert.equal(ledger.chargeOrderToKhata(db,7,100).customer.balance,832.01);
  ledger.reverseOrderDebit(db,7,100);
  assert.equal(db.customers[0].balance,732.01);
});
test('credit limit still rejects charges without mutating ledger', () => {
  const db = khataDb(), before = structuredClone(db);
  assert.equal(ledger.chargeOrderToKhata(db,7,4000).ok,false);
  assert.deepEqual(db,before);
});

// Isolate the actual route handler with tiny Express/store doubles; no server or real DB.
function routeHarness(db) {
  const fs = require('node:fs'), vm = require('node:vm');
  const handlers = new Map(), effects = [];
  const router = {get: (p,f)=>handlers.set('GET '+p,f),post:(p,f)=>handlers.set('POST '+p,f)};
  const store = {read:()=>db,appendAudit:(_db,action,detail)=>effects.push({action,detail}),write:()=>effects.push('write')};
  const module = {exports:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../routes/customers'),'utf8'), {
    module,exports:module.exports,
    require: name => ({express:{Router:()=>router},'../lib/store':store,'../lib/ledger':ledger})[name]
  });
  function settle(body) {
    const response = {code:200,body:null,status(code){this.code=code;return this;},json(payload){this.body=payload;return this;}};
    handlers.get('POST /customers/:id/settle')({params:{id:'7'},body},response);
    return response;
  }
  return {settle,effects};
}
test('customer route writes one valid settlement and audits its normalized amount', () => {
  const db = khataDb(), h = routeHarness(db);
  const response = h.settle({amount:' 500.00 ',mode:'upi'});
  assert.equal(response.code,201);
  assert.equal(response.body.customer.balance,732.01);
  assert.equal(h.effects.length,2);
  assert.equal(h.effects[0].detail,'Meera Joshi settled ₹500 via UPI');
  assert.equal(h.effects[1],'write');
});
test('customer route returns 400 and does not persist invalid amounts', () => {
  const db = khataDb(), before = structuredClone(db), h = routeHarness(db);
  const response = h.settle({amount:'not a payment'});
  assert.equal(response.code,400);
  assert.deepEqual(h.effects,[]);
  assert.deepEqual(db,before);
});

// Deterministic independent references: UTC timestamps for dates and integer paise for money.
function seeded(seed) {
  let state = seed >>> 0;
  return n => { state = (Math.imul(1664525,state) + 1013904223) >>> 0; return state % n; };
}
test('100 reproducible date-range cases agree with UTC timestamp reference', () => {
  const rand = seeded(20261219);
  const dateAt = day => new Date(Date.UTC(2020,0,1) + day*86400000);
  const display = (d,i) => {
    const iso = d.toISOString().slice(0,10);
    return i%2 === 0 ? iso.split('-').reverse().join('/') : iso;
  };
  for(let c=0;c<100;c++){
    const rows = Array.from({length:25},(_,i)=>({id:i+1,day:rand(1827)}));
    const db = {orders:rows.map((r,i)=>({id:r.id,date:display(dateAt(r.day),i)}))};
    const lo = rand(1827), hi = lo+rand(1827-lo);
    const reference = rows.filter(r=>r.day>=lo&&r.day<=hi).sort((a,b)=>b.day-a.day||b.id-a.id).map(r=>r.id);
    assert.deepEqual(ids(orders.list(db,{from:display(dateAt(lo),c),to:display(dateAt(hi),c+1)})),reference,'case '+c);
  }
});
test('100 reproducible settlement cases agree with integer-paise reference', () => {
  const rand = seeded(5002026);
  for(let c=0;c<100;c++){
    const opening = rand(100000), billed=rand(500000), prior=rand(300000);
    const db = {customers:[{id:7,openingBalance:opening/100,totalBilled:billed/100,totalSettled:prior/100}],settlements:[],nextSettlementId:1};
    let accumulated = prior;
    for(let j=0;j<5;j++){
      const paise=1+rand(100000);
      const payment=j%2===0 ? (paise/100).toFixed(2) : paise/100;
      const result=ledger.recordSettlement(db,7,payment);
      accumulated+=paise;
      assert.equal(result.ok,true,'case '+c);
      assert.equal(result.settlement.amount,paise/100);
      assert.equal(result.customer.totalSettled,accumulated/100);
      assert.equal(result.customer.balance,(opening+billed-accumulated)/100);
      assert.equal(ledger.listCustomers(db)[0].balance,(opening+billed-accumulated)/100);
    }
  }
});
