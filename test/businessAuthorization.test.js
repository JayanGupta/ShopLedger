'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const session = require('express-session');
const createApp = require('../server');
const { createMemorySessionStateStore } = require('../lib/auth/sessionState');

const roleSubjects = {
  Administrator: 'google-admin-sub',
  Manager: 'google-manager-sub',
  Finance: 'google-finance-sub',
  Cashier: 'google-cashier-sub',
  Customer: 'google-customer-sub'
};

function baseEnv(extra) {
  return Object.assign({
    NODE_ENV: 'test',
    PORT: '3000',
    PUBLIC_BASE_URL: 'https://shopledger.test',
    GOOGLE_OIDC_ISSUER: 'https://accounts.google.com',
    GOOGLE_OIDC_CLIENT_ID: 'shopledger-test-client',
    GOOGLE_OIDC_CLIENT_SECRET: 'test-only-client-secret-value-never-used-with-google',
    GOOGLE_OIDC_REDIRECT_URI: 'https://shopledger.test/auth/callback',
    GOOGLE_OIDC_SCOPES: 'openid email profile',
    SHOPLEDGER_ROLE_MAP_JSON: JSON.stringify(Object.fromEntries(Object.entries(roleSubjects).map(([role, subject]) => [subject, [role]]))),
    SHOPLEDGER_CUSTOMER_MAP_JSON: JSON.stringify({ [roleSubjects.Customer]: 41 }),
    SHOPLEDGER_SUBJECT_AUTHZ_VERSIONS_JSON: '{}',
    SHOPLEDGER_DISABLED_SUBJECTS_JSON: '{}',
    SESSION_SECRET: 'test-session-secret-value-with-at-least-32-bytes',
    SESSION_STORE_DRIVER: 'memory',
    REDIS_URL: '',
    SESSION_COOKIE_NAME: '__Host-shopledger.sid',
    SESSION_IDLE_TIMEOUT_MS: '1800000',
    SESSION_ABSOLUTE_TIMEOUT_MS: '28800000',
    TRUST_PROXY_HOPS: '1',
    LOGIN_RATE_WINDOW_MS: '900000',
    LOGIN_RATE_MAX: '100',
    AUTHZ_EPOCH: 'phase3-test-epoch'
  }, extra || {});
}

function makeDatabase() {
  return {
    nextOrderId: 203,
    nextSettlementId: 2,
    products: [{ id: 1, sku: 'RICE-1', name: 'Rice', category: 'Grains', unit: 'kg', hsn: '1006', price: 100, stock: 20, reserved: 0, reorderLevel: 2 }],
    customers: [
      { id: 41, name: 'Customer One', phone: '111', creditLimit: 5000, openingBalance: 0, totalBilled: 0, totalSettled: 0 },
      { id: 42, name: 'Customer Two', phone: '222', creditLimit: 5000, openingBalance: 0, totalBilled: 0, totalSettled: 0 }
    ],
    orders: [
      { id: 201, date: '2026-01-02', customer: 'Customer One', customerId: 41, paymentMode: 'cash', status: 'completed', items: [{ id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 100, qty: 1 }], subtotal: 100, discount: 0, tax: 5, total: 105 },
      { id: 202, date: '2026-01-01', customer: 'Customer Two', customerId: 42, paymentMode: 'cash', status: 'completed', items: [{ id: 1, sku: 'RICE-1', name: 'Rice', hsn: '1006', price: 100, qty: 1 }], subtotal: 100, discount: 0, tax: 5, total: 105 }
    ],
    settlements: [{ id: 1, customerId: 41, customerName: 'Customer One', date: '2026-01-02', amount: 25, mode: 'upi', note: 'test' }],
    auditLog: []
  };
}

function fakeBusinessStore() {
  const result = { data: makeDatabase(), reads: 0, writes: 0 };
  result.read = () => { result.reads += 1; return result.data; };
  result.write = value => { result.writes += 1; result.data = value; };
  result.appendAudit = (db, action, details) => { db.auditLog.push({ action, details }); };
  return result;
}

function fakeOidcProvider(clock) {
  let sequence = 0;
  const codes = new Map();
  const provider = {
    transactions: [],
    issue(code, claims) {
      const transaction = provider.transactions.at(-1);
      codes.set(code, { claims: Object.assign({
        iss: 'https://accounts.google.com', aud: 'shopledger-test-client',
        exp: Math.floor((clock() + 3600000) / 1000), nonce: transaction.nonce,
        sub: roleSubjects.Administrator
      }, claims || {}), verifier: transaction.codeVerifier });
    },
    async begin() {
      sequence += 1;
      const transaction = { state: 'state-' + sequence, nonce: 'nonce-' + sequence, codeVerifier: 'verifier-' + sequence,
        url: 'https://accounts.google.test/authorize?state=state-' + sequence };
      provider.transactions.push(transaction);
      return transaction;
    },
    async verifyCallback(callbackUrl, transaction) {
      const url = new URL(callbackUrl);
      const grant = codes.get(url.searchParams.get('code'));
      if (!grant || url.searchParams.get('state') !== transaction.state || grant.verifier !== transaction.codeVerifier) throw new Error('invalid grant');
      return grant.claims;
    }
  };
  return provider;
}

async function startApp(options) {
  options = options || {};
  const clock = () => Date.now();
  const provider = fakeOidcProvider(clock);
  const businessStore = options.businessStore || fakeBusinessStore();
  const app = await createApp({
    env: baseEnv(options.env), oidcProvider: provider, businessStore,
    sessionStore: options.sessionStore || new session.MemoryStore(),
    sessionStateStore: options.sessionStateStore || createMemorySessionStateStore(), clock
  });
  const server = http.createServer(app);
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return {
    baseUrl: 'http://127.0.0.1:' + server.address().port,
    provider,
    businessStore,
    close: () => new Promise(resolve => server.close(resolve))
  };
}

function cookieHeader(jar) {
  return Object.entries(jar || {}).map(([name, value]) => name + '=' + value).join('; ');
}

function mergeCookies(jar, response) {
  const next = Object.assign({}, jar || {});
  for (const entry of response.headers.getSetCookie()) {
    const pair = entry.split(';', 1)[0];
    const equals = pair.indexOf('=');
    if (equals < 0) continue;
    const name = pair.slice(0, equals);
    if (/Max-Age=0/i.test(entry)) delete next[name];
    else next[name] = pair.slice(equals + 1);
  }
  return next;
}

function headers(jar, extra) {
  return Object.assign({ 'x-forwarded-proto': 'https', cookie: cookieHeader(jar) }, extra || {});
}

async function authenticateSubject(context, subject) {
  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: headers({}) });
  let jar = mergeCookies({}, begin);
  const state = new URL(begin.headers.get('location')).searchParams.get('state');
  const code = 'business-test-' + subject + '-' + context.provider.transactions.length;
  context.provider.issue(code, { sub: subject });
  const callback = await fetch(context.baseUrl + '/auth/callback?code=' + code + '&state=' + state, { redirect: 'manual', headers: headers(jar) });
  jar = mergeCookies(jar, callback);
  assert.equal(callback.status, 303);
  const csrfResponse = await fetch(context.baseUrl + '/auth/csrf', { headers: headers(jar) });
  const csrfToken = (await csrfResponse.json()).csrfToken;
  jar = mergeCookies(jar, csrfResponse);
  return { jar, csrfToken };
}

async function authenticate(context, role) {
  return authenticateSubject(context, roleSubjects[role]);
}

let idempotencySequence = 0;
async function request(context, path, auth, method, body, includeCsrf = true, extraHeaders) {
  const mutationHeaders = {};
  if ((method || 'GET').toUpperCase() === 'POST' && (path === '/api/orders' || path.indexOf('/settle') !== -1)) { idempotencySequence += 1; mutationHeaders['Idempotency-Key'] = 'auth-test-' + idempotencySequence; }
  const requestHeaders = headers(auth ? auth.jar : {}, Object.assign({}, body === undefined ? {} : { 'content-type': 'application/json' }, mutationHeaders, extraHeaders || {}));
  if (includeCsrf && auth && auth.csrfToken) requestHeaders['x-csrf-token'] = auth.csrfToken;
  return fetch(context.baseUrl + path, { method: method || 'GET', headers: requestHeaders,
    body: body === undefined ? undefined : JSON.stringify(body) });
}

const routeCases = [
  { method: 'GET', path: '/api/products', allowed: ['Administrator', 'Manager', 'Finance', 'Cashier', 'Customer'] },
  { method: 'GET', path: '/api/coupons', allowed: ['Administrator', 'Manager', 'Finance', 'Cashier', 'Customer'] },
  { method: 'GET', path: '/api/orders', allowed: ['Administrator', 'Manager', 'Finance', 'Cashier', 'Customer'] },
  { method: 'GET', path: '/api/orders/201', allowed: ['Administrator', 'Manager', 'Finance', 'Cashier', 'Customer'] },
  { method: 'POST', path: '/api/orders', body: { items: [{ id: 1, qty: 1 }], paymentMode: 'cash' }, allowed: ['Administrator', 'Manager', 'Cashier'] },
  { method: 'POST', path: '/api/orders/202/cancel', body: { reason: 'test cancel' }, allowed: ['Administrator', 'Manager'] },
  { method: 'GET', path: '/api/customers', allowed: ['Administrator', 'Manager', 'Finance', 'Cashier', 'Customer'] },
  { method: 'POST', path: '/api/customers/41/settle', body: { amount: 5, mode: 'upi' }, allowed: ['Administrator', 'Manager', 'Finance', 'Cashier'] },
  { method: 'GET', path: '/api/reports/dashboard', allowed: ['Administrator', 'Manager'] },
  { method: 'GET', path: '/api/reports/gst-reconciliation', allowed: ['Administrator', 'Finance'] },
  { method: 'POST', path: '/api/pricing/preview', body: { items: [{ id: 1, qty: 1 }] }, allowed: ['Administrator', 'Manager', 'Finance', 'Cashier', 'Customer'] },
  { method: 'GET', path: '/api/admin/export', allowed: ['Administrator'] },
  { method: 'GET', path: '/orders/201/invoice', allowed: ['Administrator', 'Manager', 'Finance', 'Cashier', 'Customer'] }
];

test('BUSINESS AUTH: every active business route rejects requests without a session before store access', async t => {
  const context = await startApp();
  t.after(context.close);
  for (const route of routeCases) {
    const reads = context.businessStore.reads;
    const response = await request(context, route.path, null, route.method, route.body, false);
    assert.equal(response.status, 401, route.method + ' ' + route.path);
    assert.equal(context.businessStore.reads, reads, route.method + ' ' + route.path + ' must reject before storage access');
  }
});

test('BUSINESS AUTH: complete role-by-route matrix', async t => {
  for (const role of ['Administrator', 'Manager', 'Finance', 'Cashier', 'Customer']) {
    const context = await startApp();
    t.after(context.close);
    const auth = await authenticate(context, role);
    for (const route of routeCases) {
      const expected = route.allowed.includes(role)
        ? (route.method === 'POST' && (route.path === '/api/orders' || route.path.indexOf('/settle') !== -1) ? 201 : 200)
        : 403;
      const readsBefore = context.businessStore.reads;
      const response = await request(context, route.path, auth, route.method, route.body);
      assert.equal(response.status, expected, role + ' => ' + route.method + ' ' + route.path);
      if (expected === 403) assert.equal(context.businessStore.reads, readsBefore, role + ' denial must happen before store access: ' + route.path);
      if (expected === 200 && route.path === '/api/orders' && role === 'Customer') {
        const orders = await response.json();
        assert.deepEqual(orders.map(order => order.customerId), [41]);
      }
      if (expected === 200 && route.path === '/api/customers' && role === 'Customer') {
        const data = await response.json();
        assert.deepEqual(data.customers.map(customer => customer.id), [41]);
        assert.deepEqual(data.settlements.map(settlement => settlement.customerId), [41]);
      }
    }
  }
});

test('BUSINESS AUTH: customer ownership ignores manipulated IDs and hides other customer records', async t => {
  const context = await startApp();
  t.after(context.close);
  const auth = await authenticate(context, 'Customer');
  const ownOrder = await request(context, '/api/orders/201?customerId=42', auth);
  const otherOrder = await request(context, '/api/orders/202?customerId=41', auth);
  const otherInvoice = await request(context, '/orders/202/invoice?customerId=41', auth);
  const customerList = await request(context, '/api/customers?customerId=42', auth);
  assert.equal(ownOrder.status, 200);
  assert.equal(otherOrder.status, 404);
  assert.equal(otherInvoice.status, 404);
  assert.equal(customerList.status, 200);
  assert.deepEqual((await customerList.json()).customers.map(customer => customer.id), [41]);
});

test('BUSINESS AUTH: each state-changing POST rejects missing CSRF before business reads or writes', async t => {
  const context = await startApp();
  t.after(context.close);
  const auth = await authenticate(context, 'Administrator');
  const posts = routeCases.filter(route => route.method === 'POST');
  const readsBefore = context.businessStore.reads;
  const writesBefore = context.businessStore.writes;
  for (const route of posts) {
    const response = await request(context, route.path, auth, route.method, route.body, false);
    assert.equal(response.status, 403, route.path);
  }
  assert.equal(context.businessStore.reads, readsBefore);
  assert.equal(context.businessStore.writes, writesBefore);
});

test('BUSINESS AUTH: legacy shared-token and query-string export bypasses are rejected', async t => {
  const context = await startApp();
  t.after(context.close);
  const before = context.businessStore.reads;
  const bearer = await fetch(context.baseUrl + '/api/admin/export', {
    headers: headers({}, { authorization: 'Bearer old-shared-admin-token-value-1234567890' })
  });
  const query = await fetch(context.baseUrl + '/api/admin/export?token=old-shared-admin-token-value-1234567890');
  assert.equal(bearer.status, 401);
  assert.equal(query.status, 401);
  assert.equal(context.businessStore.reads, before);
});

test('BUSINESS AUTH: session revocation and authorization changes still deny protected routes', async t => {
  const context = await startApp();
  t.after(context.close);
  const auth = await authenticate(context, 'Administrator');
  const before = await request(context, '/api/admin/export', auth);
  assert.equal(before.status, 200);
  const logout = await request(context, '/auth/logout', auth, 'POST', {}, true);
  assert.equal(logout.status, 204);
  const after = await request(context, '/api/admin/export', auth);
  assert.equal(after.status, 401);
});

test('BUSINESS AUTH: changed subject authorization mapping invalidates an existing protected session', async t => {
  const sessionStore = new session.MemoryStore();
  const sessionStateStore = createMemorySessionStateStore();
  const first = await startApp({ sessionStore, sessionStateStore });
  t.after(first.close);
  const auth = await authenticate(first, 'Administrator');
  const changedRoleMap = JSON.stringify({
    [roleSubjects.Administrator]: ['Manager'],
    [roleSubjects.Manager]: ['Manager'],
    [roleSubjects.Finance]: ['Finance'],
    [roleSubjects.Cashier]: ['Cashier'],
    [roleSubjects.Customer]: ['Customer']
  });
  const second = await startApp({ sessionStore, sessionStateStore, env: { SHOPLEDGER_ROLE_MAP_JSON: changedRoleMap } });
  t.after(second.close);
  const response = await request(second, '/api/admin/export', auth);
  assert.equal(response.status, 401);
});

test('BUSINESS AUTH: authenticated unmapped identity is denied invoice access before storage read', async t => {
  const context = await startApp();
  t.after(context.close);
  const auth = await authenticateSubject(context, 'google-unmapped-subject');
  const before = context.businessStore.reads;
  const response = await request(context, '/orders/201/invoice', auth);
  assert.equal(response.status, 403);
  assert.equal(context.businessStore.reads, before);
});

test('BUSINESS ORDER: Cashier may create a completed order', async t => {
  const context = await startApp();
  t.after(context.close);
  const auth = await authenticate(context, 'Cashier');
  const response = await request(context, '/api/orders', auth, 'POST', { items: [{ id: 1, qty: 1 }], status: 'completed' });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).status, 'completed');
});

test('BUSINESS ORDER: Cashier may create a pending order', async t => {
  const context = await startApp();
  t.after(context.close);
  const auth = await authenticate(context, 'Cashier');
  const response = await request(context, '/api/orders', auth, 'POST', { items: [{ id: 1, qty: 1 }], status: 'pending' });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).status, 'pending');
});

test('BUSINESS ORDER: missing initial status retains the completed default', async t => {
  const context = await startApp();
  t.after(context.close);
  const auth = await authenticate(context, 'Cashier');
  const response = await request(context, '/api/orders', auth, 'POST', { items: [{ id: 1, qty: 1 }] });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).status, 'completed');
});

test('BUSINESS ORDER: cancelled and unknown statuses are rejected without store reads or writes', async t => {
  for (const status of ['cancelled', 'archived']) {
    const context = await startApp();
    t.after(context.close);
    const auth = await authenticate(context, 'Cashier');
    const readsBefore = context.businessStore.reads;
    const writesBefore = context.businessStore.writes;
    const stockBefore = context.businessStore.data.products[0].stock;
    const reservedBefore = context.businessStore.data.products[0].reserved;
    const orderCountBefore = context.businessStore.data.orders.length;
    const response = await request(context, '/api/orders', auth, 'POST', { items: [{ id: 1, qty: 1 }], status });
    assert.equal(response.status, 400, status);
    assert.deepEqual(await response.json(), { error: 'Invalid initial order status' });
    assert.equal(context.businessStore.reads, readsBefore, status + ' status must be rejected before a store read');
    assert.equal(context.businessStore.writes, writesBefore, status + ' status must not write');
    assert.equal(context.businessStore.data.products[0].stock, stockBefore, status + ' status must not change inventory');
    assert.equal(context.businessStore.data.products[0].reserved, reservedBefore, status + ' status must not reserve inventory');
    assert.equal(context.businessStore.data.orders.length, orderCountBefore, status + ' status must not create an order');
  }
});
