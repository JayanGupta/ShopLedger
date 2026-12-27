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
  global.sessionStorage = {getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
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
  return { requests, element };
}

test('late preview cannot replace a cleared cart and double clicks send one sale', t => {
  const { element, requests } = loadUI(t);
  updateCartPreview();
  const preview = requests.at(-1);
  cart.set(1, 0);
  updateCartPreview();
  preview.respond(200, { totals: { total: 100 } });
  assert.equal(element('preview-total').textContent, '₹0.00');
  cart.set(1, 1);
  const button = element('place');
  button.onclick();
  button.onclick();
  assert.equal(requests.filter(req => req.url === '/api/orders').length, 1);
  requests.at(-1).onerror();
  assert.equal(button.disabled, false);
});

test('order and settlement text renders as literal text', t => {
  const { element, requests } = loadUI(t);
  loadOrders();
  requests.at(-1).respond(200, {items:[{ id: 1, customer: '<shop>' }],next:null});
  assert.match(element('#orders tbody').textContent, /<shop>/);
  renderKhataTable([], [{ note: '<note>' }]);
  assert.match(element('settlements-list').textContent, /<note>/);
});

test('ambiguous payment responses retain the key until confirmation', t => {
  const {requests} = loadUI(t);
  const {post} = require('../public/js/http.js');
  const pay = () => {
    post('/api/customers/1/settle',{amount:12},()=>{});
    return requests.at(-1);
  };
  const first = pay();
  const key = first['Idempotency-Key'];
  assert.ok(key);
  first.ontimeout();
  for (const status of [502, 201, 429]) {
    const retry = pay();
    assert.equal(retry['Idempotency-Key'], key);
    retry.respond(status, {});
  }
  const final = pay();
  assert.equal(final['Idempotency-Key'],key);
  final.respond(201,{settlement:{id:5}});
  assert.notEqual(pay()['Idempotency-Key'],key);
});
