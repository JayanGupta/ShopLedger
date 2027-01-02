const test = require('node:test');
const assert = require('node:assert/strict');
const { cart } = require('../public/js/cart.js');
const { loadProducts } = require('../public/js/products.js');
const { bindCheckout } = require('../public/js/checkout.js');
const { updateCartPreview } = require('../public/js/preview.js');
const { loadOrders } = require('../public/js/orders.js');
const { renderKhataTable } = require('../public/js/khata.js');

function node() {
  return {
    value: '', dataset: {}, style: {}, children: [],
    append(...items) { this.children.push(...items); },
    replaceChildren(...items) { this.children = items; },
    get textContent() { return this.children.map(c => c?.textContent ?? c).join(''); },
    set textContent(value) { this.replaceChildren(value); }
  };
}

function loadUI(t) {
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, node());
    return elements.get(id);
  };
  const requests = [];
  class FakeRequest {
    open(method, url) { this.url = url; }
    setRequestHeader(k,v) { this[k] = v; }
    send() { requests.push(this); }
    respond(status, data) {
      this.status = status;
      this.responseText = JSON.stringify(data);
      this.onload();
    }
  }
  global.window = {crypto:require('node:crypto')};
  const storage = new Map();
  global.sessionStorage = {get length(){return storage.size;}, key:i=>[...storage.keys()][i],getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  t.after(() => { delete global.sessionStorage; });
  global.XMLHttpRequest = FakeRequest;
  global.document = { getElementById: element, querySelector: element, createElement: node };
  t.after(() => {
    delete global.window;
    delete global.document;
    delete global.XMLHttpRequest;
    cart.clear();
  });
  bindCheckout(() => {});
  loadProducts(() => {});
  requests.at(-1).respond(200, [{ id: 1, name: 'Rice', price: 100 }]);
  cart.set(1, 1);
  return { requests, element, storage };
}

test('late preview cannot replace a cleared cart and double clicks send one sale', async t => {
  const { element, requests } = loadUI(t);
  updateCartPreview();
  const preview = requests.at(-1);
  cart.set(1, 0);
  updateCartPreview();
  preview.respond(200, { totals: { total: 100 } });
  assert.equal(element('preview-total').textContent, '₹0.00');
  cart.set(1, 1);
  const button = element('place');
  await Promise.all([button.onclick(),button.onclick()]);
  assert.equal(requests.filter(req => req.url === '/api/orders').length, 1);
  requests.at(-1).onerror();
  assert.equal(button.disabled, false);
});

test('register distinguishes filters, network and server failures and retries the filtered page',t=>{
  const {element,requests} = loadUI(t);
  element('orders-search').value = 'sample & test';
  loadOrders();
  requests.at(-1).respond(400,{});
  assert.match(element('order-page').textContent,/date range/);
  assert.equal(element('retry-orders').hidden,true);
  loadOrders();
  const url = requests.at(-1).url;
  requests.at(-1).onerror();
  assert.match(element('order-page').textContent,/network/);
  assert.equal(element('retry-orders').hidden,false);
  element('retry-orders').onclick();
  assert.equal(requests.at(-1).url,url);
  requests.at(-1).respond(503,{});
  assert.match(element('order-page').textContent,/server/);
  element('retry-orders').onclick();
  requests.at(-1).respond(200,{items:[],next:null});
  assert.equal(element('retry-orders').hidden,true);
  assert.equal(element('orders-search').value,'sample & test');
});

test('recovery notices acknowledge only confirmed records and can be dismissed separately',t=>{
  const {element} = loadUI(t);
  const {showRecovery} = require('../public/js/session.js');
  let count = 0;
  showRecovery('Saved',()=>++count);
  showRecovery('Unknown');
  const [saved,unknown] = element('recovery').children;
  const removed = [];
  for (const entry of [saved,unknown]) entry.remove = ()=>removed.push(entry);
  assert.match(unknown.textContent,/Dismiss/);
  unknown.children.at(-1).onclick();
  assert.equal(count,0);
  assert.deepEqual(removed,[unknown]);
  assert.match(saved.textContent,/Acknowledge/);
  saved.children.at(-1).onclick();
  assert.equal(count,1);
  assert.equal(removed.length,2);
});

test('failed rechecks preserve confirmed receipts until verification and acknowledgement',async t=>{
  const {element,requests,storage} = loadUI(t);
  const {setOperator,post,recoverReceipts,abandonRetry} = require('../public/js/http.js');
  const {showRecovery} = require('../public/js/session.js');
  const user = {name:'staff',csrfToken:'test'};
  const url = '/api/orders';
  await setOperator(user);
  await post(url,{},()=>{});
  const key = requests.at(-1)['Idempotency-Key'];
  requests.at(-1).ontimeout();
  await recoverReceipts(()=>{});
  requests.at(-1).respond(200,{saved:true,orderId:12});
  await setOperator(user);
  await recoverReceipts(showRecovery);
  requests.at(-1).onerror();
  for (const response of [{saved:false},null,{saved:true,orderId:12}]) {
    const notice = element('recovery').children.at(-1);
    notice.remove = ()=>{};
    assert.match(notice.textContent,/Previously saved.*Retry verification/);
    assert.equal(await abandonRetry(url),false);
    const count = requests.length;
    await post(url,{},code=>assert.equal(code,0));
    assert.equal(requests.length,count);
    notice.children.at(-1).onclick();
    assert.equal(requests.at(-1)['Idempotency-Key'],key);
    requests.at(-1).respond(response ? 200 : 503,response);
  }
  const saved = element('recovery').children.at(-1);
  saved.remove = ()=>{};
  assert.match(saved.textContent,/Order #12.*Acknowledge/);
  assert.equal(await abandonRetry(url),false);
  saved.children.at(-1).onclick();
  assert.equal(storage.size,0);
  await post(url,{},()=>{});
  assert.notEqual(requests.at(-1)['Idempotency-Key'],key);
});

test('order and settlement text renders as literal text', t => {
  const { element, requests } = loadUI(t);
  loadOrders();
  requests.at(-1).respond(200, {items:[{ id: 1, customer: '<shop>' }],next:null});
  assert.match(element('#orders tbody').textContent, /<shop>/);
  renderKhataTable([], [{ note: '<note>' }]);
  assert.match(element('settlements-list').textContent, /<note>/);
});

test('raw and ownerless retries recover only under matching operator and route',async t=>{
  const {storage,requests} = loadUI(t);
  const {setOperator,recoverReceipts,recoverPayments,post} = require('../public/js/http.js');
  const user = {name:'staff',csrfToken:'test'};
  const url = '/api/customers/23/settle';
  for (const path of ['/api/orders',url])
    storage.set('retry:staff:'+path,JSON.stringify({body:'{}',token:path===url?'payment':'sale'}));
  await setOperator(user);
  const acks = [];
  const show = (text,ack)=>acks.push(ack);
  await recoverReceipts(show);
  assert.deepEqual(requests.slice(-2).map(r=>r['Idempotency-Key']),['sale','payment']);
  for (const r of requests.slice(-2)) r.respond(200,{saved:false});
  for (const [key,value] of storage) {
    const {token,fingerprint} = JSON.parse(value);
    storage.set(key,JSON.stringify({token,fingerprint}));
  }
  const count = requests.length;
  await setOperator({name:'other',csrfToken:'test'});
  await recoverReceipts(assert.fail);
  await recoverPayments([{id:23}]);
  assert.equal(requests.length,count);
  await setOperator(user);
  await recoverReceipts(show);
  await recoverPayments([{id:23}]);
  assert.equal(requests.length,count+2);
  requests.at(-2).respond(200,{saved:true,orderId:1});
  requests.at(-1).respond(200,{saved:true,settlementId:2});
  assert.doesNotMatch(JSON.stringify([...storage]),/staff|customers|settle|orders/);
  for (const ack of acks.slice(-2)) assert.equal(ack(),true);
  assert.equal(storage.size,0);
  await post(url,{},()=>{});
  assert.notEqual(requests.at(-1)['Idempotency-Key'],'payment');
});

test('ambiguous payment responses retain the key until confirmation', async t => {
  const {requests} = loadUI(t);
  const {post} = require('../public/js/http.js');
  const pay = async () => {
    await post('/api/customers/1/settle',{amount:12},()=>{});
    return requests.at(-1);
  };
  const first = await pay();
  const key = first['Idempotency-Key'];
  assert.ok(key);
  first.ontimeout();
  for (const status of [502, 201, 429]) {
    const retry = await pay();
    assert.equal(retry['Idempotency-Key'], key);
    retry.respond(status, {});
  }
  const final = await pay();
  assert.equal(final['Idempotency-Key'],key);
  final.respond(201,{settlement:{id:5}});
  assert.notEqual((await pay())['Idempotency-Key'],key);
});

test('opaque retries survive expiry for the same operator and clear on revocation',async t=>{
  const {storage,requests} = loadUI(t);
  const {setOperator,post} = require('../public/js/http.js');
  const data = {amount:'14.50',note:'Private receipt'};
  const url = '/api/customers/23/settle';
  storage.set('retry:staff:'+url,JSON.stringify({body:JSON.stringify(data),token:'original'}));
  storage.set('unrelated','keep');
  await setOperator({name:'staff',csrfToken:'csrf'});
  await post(url,data,()=>{});
  const request = requests.at(-1);
  assert.equal(request['Idempotency-Key'],'original');
  assert.doesNotMatch(JSON.stringify([...storage]),/staff|customers|14\.50|Private|receipt|csrf/);
  request.getResponseHeader = key=>key==='X-ShopLedger-Auth'?'oidc':null;
  window.location = {replace:()=>{}};
  request.ontimeout();
  const {get,recoverReceipts} = require('../public/js/http.js');
  get('/api/me',()=>{});
  const expired = requests.at(-1);
  expired.getResponseHeader = request.getResponseHeader;
  expired.respond(401,{});
  await setOperator({name:'other',csrfToken:'other'});
  await recoverReceipts(assert.fail);
  assert.equal(requests.at(-1),expired);
  await setOperator({name:'staff',csrfToken:'fresh'});
  let notice,ack;
  await recoverReceipts((text,done)=>{notice=text;ack=done;});
  assert.equal(requests.at(-1).url,'/api/operation-receipt');
  requests.at(-1).respond(200,{saved:true,settlementId:501});
  assert.match(notice,/Settlement #501/);
  await post(url,data,(code)=>assert.equal(code,0));
  assert.equal(requests.at(-1).url,'/api/operation-receipt');
  assert.equal(ack(),true);
  await post(url,data,()=>{});
  const retry = requests.at(-1);
  assert.notEqual(retry['Idempotency-Key'],'original');
  assert.equal(ack(),false);
  assert.equal(retry['X-CSRF-Token'],'fresh');
  retry.getResponseHeader = key=>key==='X-ShopLedger-Auth'?'oidc':'1';
  retry.respond(403,{});
  assert.deepEqual([...storage],[['unrelated','keep']]);
});

test('an unresolved sale keeps its key, an acknowledged sale permits an identical new sale',async t=>{
  const {requests} = loadUI(t);
  const {post,recoverReceipts} = require('../public/js/http.js');
  const sell = ()=>post('/api/orders',{items:[{id:1,qty:1}]},()=>{});
  await sell();
  const key = requests.at(-1)['Idempotency-Key'];
  requests.at(-1).ontimeout();
  await recoverReceipts((text,ack)=>assert.equal(ack,undefined));
  requests.at(-1).respond(200,{saved:false});
  await sell();
  assert.equal(requests.at(-1)['Idempotency-Key'],key);
  requests.at(-1).ontimeout();
  await recoverReceipts((text,ack)=>{
    assert.match(text,/Order #1001 was created/);
    assert.equal(ack(),true);
  });
  requests.at(-1).respond(200,{saved:true,orderId:1001,operation:'created'});
  await sell();
  assert.notEqual(requests.at(-1)['Idempotency-Key'],key);
});
