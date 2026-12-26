'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
const script = fs.readFileSync(path.join(root, 'public/js/app.js'), 'utf8');

function browser(options) {
  options = options || {};
  const elements = new Map();
  const selectorElements = new Map();
  const requests = [];
  const assignedUrls = [];
  const openedTabs = [];
  function getElement(id) {
    if (!elements.has(id)) {
      elements.set(id, {
        id,
        hidden: id === 'app-shell' || id === 'login-btn' || id === 'gate-logout-btn',
        value: '', textContent: '', innerHTML: '', className: '', style: {},
        onclick: null, oninput: null, onchange: null,
        focus() {},
        getAttribute(name) { return this.attributes && this.attributes[name] || null; }
      });
    }
    return elements.get(id);
  }

  const roleElements = [];
  for (const match of html.matchAll(/<[^>]*data-roles="([^"]+)"[^>]*>/g)) {
    const idMatch = /\bid="([^"]+)"/.exec(match[0]);
    const item = idMatch ? getElement(idMatch[1]) : { hidden: false };
    item.attributes = { 'data-roles': match[1] };
    item.getAttribute = name => item.attributes[name] || null;
    roleElements.push(item);
  }

  const document = {
    getElementById: getElement,
    querySelector(selector) {
      if (!selectorElements.has(selector)) selectorElements.set(selector, { innerHTML: '' });
      return selectorElements.get(selector);
    },
    querySelectorAll(selector) {
      if (selector === '[data-roles]') return roleElements;
      return [];
    }
  };

  function responseFor(xhr) {
    if (options.response) {
      const value = options.response(xhr);
      if (value) return value;
    }
    if (xhr.url === '/auth/me') return { status: options.authenticated === false ? 401 : 200,
      body: options.authenticated === false ? { error: 'Authentication required' } : { authenticated: true, roles: options.roles || ['Cashier'] } };
    if (xhr.url === '/auth/csrf') return { status: 200, body: { csrfToken: 'csrf-token-test-only' } };
    if (xhr.url === '/api/products') return { status: 200, body: [] };
    if (xhr.url === '/api/customers') return { status: 200, body: { customers: [], settlements: [] } };
    if (xhr.url === '/api/reports/dashboard') return { status: 200, body: { summary: { inventory: {} } } };
    if (xhr.url === '/api/reports/gst-reconciliation') return { status: 200, body: { rows: [], mismatchCount: 0, totalChecked: 0 } };
    if (xhr.url.indexOf('/api/orders?') === 0) return { status: 200, body: [{ id: 201, date: '2026-01-01', customer: 'Test', customerId: 41,
      paymentMode: 'cash', status: 'pending', items: [], subtotal: 0, discount: 0, tax: 0, total: 0 }] };
    if (xhr.url === '/auth/logout') return { status: 204, body: null };
    return { status: 200, body: {} };
  }

  class FakeXMLHttpRequest {
    constructor() { this.headers = {}; this.status = 0; this.responseText = ''; }
    open(method, url) { this.method = method; this.url = url; }
    setRequestHeader(name, value) { this.headers[name] = value; }
    send(body) {
      this.body = body;
      requests.push(this);
      const result = responseFor(this);
      this.status = result.status;
      this.responseText = result.body === null ? '' : JSON.stringify(result.body);
      if (this.onload) this.onload();
    }
  }

  const window = {
    location: { assign(url) { assignedUrls.push(url); } },
    open(url, target) {
      const tab = { opener: window, location: { href: url }, closed: false, close() { this.closed = true; } };
      openedTabs.push({ tab, target });
      return tab;
    }
  };
  const context = { document, window, XMLHttpRequest: FakeXMLHttpRequest, console, setTimeout, clearTimeout };
  vm.runInNewContext(script, context, { filename: 'public/js/app.js' });
  return { context, elements, roleElements, requests, assignedUrls, openedTabs };
}

test('FRONTEND AUTH: unauthenticated startup shows login and makes no business requests', () => {
  const page = browser({ authenticated: false });
  assert.equal(page.elements.get('auth-gate').hidden, false);
  assert.equal(page.elements.get('app-shell').hidden, true);
  assert.equal(page.elements.get('login-btn').hidden, false);
  assert.deepEqual(page.requests.map(request => request.url), ['/auth/me']);
  page.elements.get('login-btn').onclick();
  assert.deepEqual(page.assignedUrls, ['/auth/login']);
});

test('FRONTEND AUTH: restored session fetches CSRF before loading business data', () => {
  const page = browser({ roles: ['Cashier'] });
  assert.equal(page.elements.get('app-shell').hidden, false);
  assert.equal(page.elements.get('auth-gate').hidden, true);
  assert.equal(page.elements.get('user-role').textContent, 'Cashier');
  assert.deepEqual(page.requests.slice(0, 2).map(request => request.url), ['/auth/me', '/auth/csrf']);
  assert.ok(page.requests.some(request => request.url === '/api/products'));
  assert.ok(!page.requests.some(request => request.url.indexOf('/api/reports/') === 0));
});

test('FRONTEND AUTH: the five roles see only actions allowed by the backend matrix', () => {
  const cases = {
    Customer: { checkout: false, settlement: false, kpi: false, gst: false, export: false },
    Cashier: { checkout: true, settlement: true, kpi: false, gst: false, export: false },
    Finance: { checkout: false, settlement: true, kpi: false, gst: true, export: false },
    Manager: { checkout: true, settlement: true, kpi: true, gst: false, export: false },
    Administrator: { checkout: true, settlement: true, kpi: true, gst: true, export: true }
  };
  for (const role of Object.keys(cases)) {
    const page = browser({ roles: [role] });
    const expected = cases[role];
    assert.equal(!page.elements.get('place').hidden, expected.checkout, role + ' checkout');
    assert.equal(!page.elements.get('settlement-panel').hidden, expected.settlement, role + ' settlement');
    assert.equal(!page.elements.get('kpi-strip').hidden, expected.kpi, role + ' dashboard');
    assert.equal(!page.elements.get('gst-reconciliation-panel').hidden, expected.gst, role + ' GST report');
    assert.equal(!page.elements.get('admin-export').hidden, expected.export, role + ' export');
  }
});

test('FRONTEND AUTH: Customer order rows retain invoice links but hide cancellation', () => {
  const page = browser({ roles: ['Customer'] });
  page.elements.get('tab-orders').onclick();
  const table = page.context.document.querySelector('#orders tbody');
  assert.match(table.innerHTML, /\/orders\/201\/invoice/);
  assert.doesNotMatch(table.innerHTML, /Cancel/);
});

test('FRONTEND AUTH: invoice links open only after the backend confirms the session', () => {
  const page = browser({ roles: ['Customer'] });
  const event = { prevented: false, preventDefault() { this.prevented = true; } };
  page.context.window.openInvoice(event, '/orders/201/invoice');
  assert.equal(event.prevented, true);
  assert.equal(page.openedTabs.length, 1);
  assert.equal(page.openedTabs[0].tab.location.href, '/orders/201/invoice');
  assert.equal(page.openedTabs[0].tab.opener, null);
  assert.ok(page.requests.some(request => request.url === '/auth/me'));
});

test('FRONTEND AUTH: expired invoice-link sessions return through backend login', () => {
  let sessionChecks = 0;
  const page = browser({ roles: ['Customer'], response(xhr) {
    if (xhr.url === '/auth/me' && ++sessionChecks > 1) return { status: 401, body: { error: 'Authentication required' } };
    return null;
  } });
  page.context.window.openInvoice({ preventDefault() {} }, '/orders/201/invoice');
  assert.equal(page.openedTabs[0].tab.closed, true);
  assert.equal(page.elements.get('app-shell').hidden, true);
  assert.equal(page.assignedUrls.length, 1);
  assert.match(page.assignedUrls[0], /^\/auth\/login\?returnTo=/);
  assert.equal(decodeURIComponent(page.assignedUrls[0].split('returnTo=')[1]), '/orders/201/invoice');
});

test('FRONTEND AUTH: Manager order rows show the permitted cancellation action', () => {
  const page = browser({ roles: ['Manager'] });
  page.elements.get('tab-orders').onclick();
  const table = page.context.document.querySelector('#orders tbody');
  assert.match(table.innerHTML, /cancelOrder\(201\)/);
});

test('FRONTEND AUTH: order and customer text from APIs is escaped before HTML rendering', () => {
  const page = browser({ roles: ['Manager'], response(xhr) {
    if (xhr.url.indexOf('/api/orders?') === 0) return { status: 200, body: [{ id: 201, date: '2026-01-01',
      customer: '<img src=x onerror=alert(1)>', customerId: 41, paymentMode: 'cash', status: 'pending',
      items: [{ name: '<script>alert(1)</script>', qty: 1 }], subtotal: 0, discount: 0, tax: 0, total: 0 }] };
    if (xhr.url === '/api/customers') return { status: 200, body: {
      customers: [{ id: 41, name: '<svg onload=alert(1)>', phone: '555', type: 'Retail', gstin: '', creditLimit: 1,
        openingBalance: 0, totalBilled: 0, totalSettled: 0, balance: 0 }],
      settlements: [{ customerId: 41, customerName: '<script>bad()</script>', amount: 1, date: '2026-01-01', mode: 'upi', note: '<b>note</b>' }]
    } };
    return null;
  } });
  page.elements.get('tab-orders').onclick();
  assert.match(page.context.document.querySelector('#orders tbody').innerHTML, /&lt;img/);
  assert.doesNotMatch(page.context.document.querySelector('#orders tbody').innerHTML, /<img/);
  page.context.loadCustomersDropdown();
  assert.match(page.elements.get('customer-select').innerHTML, /&lt;svg/);
  assert.doesNotMatch(page.elements.get('settlements-list').innerHTML, /<script/);
});

test('FRONTEND AUTH: all POST requests attach the in-memory CSRF token and logout returns to login', () => {
  const page = browser({ roles: ['Cashier'] });
  page.context.post('/api/pricing/preview', {}, () => {});
  const preview = page.requests.at(-1);
  assert.equal(preview.headers['X-CSRF-Token'], 'csrf-token-test-only');
  page.elements.get('logout-btn').onclick();
  const logout = page.requests.at(-1);
  assert.equal(logout.url, '/auth/logout');
  assert.equal(logout.headers['X-CSRF-Token'], 'csrf-token-test-only');
  assert.equal(page.elements.get('app-shell').hidden, true);
  assert.equal(page.elements.get('auth-gate').hidden, false);
});

test('FRONTEND AUTH: expired sessions show login and forbidden responses show a safe notice', () => {
  let productRequests = 0;
  const expired = browser({ roles: ['Cashier'], response(xhr) {
    if (xhr.url === '/api/products' && ++productRequests > 1) return { status: 401, body: { error: 'Authentication required' } };
    return null;
  } });
  expired.context.get('/api/products', () => {});
  assert.equal(expired.elements.get('app-shell').hidden, true);
  assert.match(expired.elements.get('auth-message').textContent, /session has expired/i);

  const forbidden = browser({ roles: ['Cashier'], response(xhr) {
    if (xhr.url === '/api/reports/dashboard') return { status: 403, body: { error: 'Insufficient permissions' } };
    return null;
  } });
  forbidden.context.get('/api/reports/dashboard', () => {});
  assert.equal(forbidden.elements.get('app-shell').hidden, false);
  assert.match(forbidden.elements.get('app-notice').textContent, /do not have permission/i);
});

test('FRONTEND AUTH: no-role identity sees no business UI and can sign out', () => {
  const page = browser({ roles: [] });
  assert.equal(page.elements.get('app-shell').hidden, true);
  assert.equal(page.elements.get('login-btn').hidden, true);
  assert.equal(page.elements.get('gate-logout-btn').hidden, false);
  page.elements.get('gate-logout-btn').onclick();
  assert.equal(page.elements.get('login-btn').hidden, false);
});

test('FRONTEND AUTH: no browser credential storage or Google token handling is added', () => {
  assert.doesNotMatch(script, /localStorage|sessionStorage/);
  assert.match(script, /window\.location\.assign\('\/auth\/login'\)/);
  assert.match(script, /X-CSRF-Token/);
});
