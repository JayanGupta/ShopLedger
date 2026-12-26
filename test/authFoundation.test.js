'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const session = require('express-session');
const createApp = require('../server');
const { loadAuthConfig } = require('../lib/auth/config');
const { createGoogleOidcProvider } = require('../lib/auth/googleOidc');
const { createMemorySessionStateStore } = require('../lib/auth/sessionState');
const { createRuntimeResources } = require('../lib/auth/runtime');

function baseEnv(overrides) {
  return Object.assign({
    NODE_ENV: 'test',
    PORT: '3000',
    PUBLIC_BASE_URL: 'https://shopledger.test',
    GOOGLE_OIDC_ISSUER: 'https://accounts.google.com',
    GOOGLE_OIDC_CLIENT_ID: 'shopledger-test-client',
    GOOGLE_OIDC_CLIENT_SECRET: 'test-only-client-secret-value-never-used-with-google',
    GOOGLE_OIDC_REDIRECT_URI: 'https://shopledger.test/auth/callback',
    GOOGLE_OIDC_SCOPES: 'openid email profile',
    SHOPLEDGER_ROLE_MAP_JSON: JSON.stringify({
      'google-admin-sub': ['Administrator'],
      'google-cashier-sub': ['Cashier'],
      'google-customer-sub': ['Customer']
    }),
    SHOPLEDGER_CUSTOMER_MAP_JSON: JSON.stringify({ 'google-customer-sub': 41 }),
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
    LOGIN_RATE_MAX: '10',
    AUTHZ_EPOCH: 'phase2-test-epoch'
  }, overrides || {});
}

function fakeOidcProvider(clock) {
  let sequence = 0;
  const codes = new Map();
  const provider = {
    transactions: [],
    issue(code, claims, expectedVerifier) {
      const transaction = provider.transactions[provider.transactions.length - 1];
      codes.set(code, {
        claims: Object.assign({
          iss: 'https://accounts.google.com',
          aud: 'shopledger-test-client',
          exp: Math.floor((clock() + 3600000) / 1000),
          nonce: transaction.nonce,
          sub: 'google-admin-sub'
        }, claims || {}),
        expectedVerifier: expectedVerifier || transaction.codeVerifier
      });
    },
    async begin() {
      sequence += 1;
      const transaction = {
        state: 'state-' + sequence,
        nonce: 'nonce-' + sequence,
        codeVerifier: 'pkce-verifier-' + sequence,
        url: 'https://accounts.google.test/authorize?state=state-' + sequence +
          '&nonce=nonce-' + sequence + '&code_challenge=challenge-' + sequence +
          '&code_challenge_method=S256'
      };
      provider.transactions.push(transaction);
      return transaction;
    },
    async verifyCallback(callbackUrl, transaction) {
      const url = new URL(callbackUrl);
      if (url.searchParams.get('state') !== transaction.state) throw new Error('state mismatch');
      const result = codes.get(url.searchParams.get('code'));
      if (!result || result.expectedVerifier !== transaction.codeVerifier) throw new Error('PKCE mismatch');
      return result.claims;
    }
  };
  return provider;
}

async function startApp(options) {
  const clock = options && options.clock ? options.clock : () => Date.now();
  const provider = options && options.provider ? options.provider : fakeOidcProvider(clock);
  const env = baseEnv(options && options.env);
  const app = await createApp({
    env,
    oidcProvider: provider,
    sessionStore: options && options.sessionStore ? options.sessionStore : new session.MemoryStore(),
    sessionStateStore: options && options.sessionStateStore ? options.sessionStateStore : createMemorySessionStateStore(),
    businessStore: options && options.businessStore,
    clock
  });
  const server = http.createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  return {
    app,
    provider,
    env,
    baseUrl: 'http://127.0.0.1:' + address.port,
    close: () => new Promise(resolve => server.close(resolve))
  };
}

function cookiesFrom(response) {
  const jar = {};
  for (const entry of response.headers.getSetCookie()) {
    const first = entry.split(';', 1)[0];
    const equalAt = first.indexOf('=');
    if (equalAt < 0) continue;
    const name = first.slice(0, equalAt);
    const value = first.slice(equalAt + 1);
    if (/Max-Age=0/i.test(entry)) delete jar[name];
    else jar[name] = value;
  }
  return jar;
}

function mergeCookies(current, response) {
  return Object.assign({}, current || {}, cookiesFrom(response));
}

function cookieHeader(jar) {
  return Object.keys(jar || {}).map(name => name + '=' + jar[name]).join('; ');
}

function requestHeaders(jar, extra) {
  return Object.assign({
    'x-forwarded-proto': 'https',
    cookie: cookieHeader(jar)
  }, extra || {});
}

async function login(context, overrides) {
  const begin = await fetch(context.baseUrl + '/auth/login?returnTo=%2Fpos', {
    redirect: 'manual',
    headers: requestHeaders({})
  });
  let jar = mergeCookies({}, begin);
  const authorization = new URL(begin.headers.get('location'));
  const code = 'test-code-' + context.provider.transactions.length;
  context.provider.issue(code, overrides && overrides.claims, overrides && overrides.expectedVerifier);
  const callbackExtra = overrides && overrides.callbackQuery ? overrides.callbackQuery : '';
  const callback = await fetch(context.baseUrl + '/auth/callback?code=' + encodeURIComponent(code) +
    '&state=' + encodeURIComponent(authorization.searchParams.get('state')) + callbackExtra, {
    redirect: 'manual',
    headers: requestHeaders(jar)
  });
  jar = mergeCookies(jar, callback);
  return { begin, authorization, callback, jar };
}

test('AUTH HTTP: valid login rotates session and returns explicit mapped role', async t => {
  const context = await startApp();
  t.after(context.close);

  const result = await login(context);
  assert.equal(result.callback.status, 303);
  assert.equal(result.callback.headers.get('location'), '/pos');
  const oldSession = cookiesFrom(result.begin)[context.env.SESSION_COOKIE_NAME];
  const newSession = result.jar[context.env.SESSION_COOKIE_NAME];
  assert.ok(oldSession);
  assert.ok(newSession);
  assert.notEqual(newSession, oldSession);

  const response = await fetch(context.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { authenticated: true, roles: ['Administrator'] });
});

test('AUTH HTTP: unmapped Google subject receives an empty role set', async t => {
  const context = await startApp();
  t.after(context.close);
  const result = await login(context, {
    claims: { sub: 'unmapped-google-sub' },
    callbackQuery: '&role=Administrator&customerId=9001'
  });
  assert.equal(result.callback.status, 303);
  const response = await fetch(context.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { authenticated: true, roles: [] });
});

test('AUTH HTTP: missing session returns 401 without identity data', async t => {
  const context = await startApp();
  t.after(context.close);
  const response = await fetch(context.baseUrl + '/auth/me', { headers: requestHeaders({}) });
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: 'Authentication required' });
});

test('AUTH HTTP: malformed session cookie returns 401', async t => {
  const context = await startApp();
  t.after(context.close);
  const response = await fetch(context.baseUrl + '/auth/me', {
    headers: requestHeaders({ [context.env.SESSION_COOKIE_NAME]: 'invalid-session-cookie' })
  });
  assert.equal(response.status, 401);
});

test('AUTH HTTP: OIDC state mismatch is rejected', async t => {
  const context = await startApp();
  t.after(context.close);
  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders({}) });
  const jar = mergeCookies({}, begin);
  const state = context.provider.transactions[0].state;
  context.provider.issue('state-test-code');
  const response = await fetch(context.baseUrl + '/auth/callback?code=state-test-code&state=wrong-state', {
    redirect: 'manual', headers: requestHeaders(jar)
  });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: 'Authentication response rejected' });
  assert.ok(state);
});

test('AUTH HTTP: PKCE verifier mismatch is rejected', async t => {
  const context = await startApp();
  t.after(context.close);
  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders({}) });
  const jar = mergeCookies({}, begin);
  const state = new URL(begin.headers.get('location')).searchParams.get('state');
  context.provider.issue('wrong-verifier-code', {}, 'not-the-session-verifier');
  const response = await fetch(context.baseUrl + '/auth/callback?code=wrong-verifier-code&state=' + state, {
    redirect: 'manual', headers: requestHeaders(jar)
  });
  assert.equal(response.status, 400);
});

test('AUTH HTTP: nonce mismatch is rejected', async t => {
  const context = await startApp();
  t.after(context.close);
  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders({}) });
  const jar = mergeCookies({}, begin);
  const state = new URL(begin.headers.get('location')).searchParams.get('state');
  context.provider.issue('wrong-nonce-code', { nonce: 'wrong-nonce' });
  const response = await fetch(context.baseUrl + '/auth/callback?code=wrong-nonce-code&state=' + state, {
    redirect: 'manual', headers: requestHeaders(jar)
  });
  assert.equal(response.status, 400);
});

test('AUTH HTTP: issuer mismatch is rejected', async t => {
  const context = await startApp();
  t.after(context.close);
  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders({}) });
  const jar = mergeCookies({}, begin);
  const state = new URL(begin.headers.get('location')).searchParams.get('state');

  context.provider.issue('wrong-issuer-code', { iss: 'https://attacker.invalid' });
  const wrongIssuer = await fetch(context.baseUrl + '/auth/callback?code=wrong-issuer-code&state=' + state, {
    redirect: 'manual', headers: requestHeaders(jar)
  });
  assert.equal(wrongIssuer.status, 400);
});

test('AUTH HTTP: audience mismatch is rejected', async t => {
  const context = await startApp();
  t.after(context.close);
  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders({}) });
  const jar = mergeCookies({}, begin);
  const state = new URL(begin.headers.get('location')).searchParams.get('state');
  context.provider.issue('wrong-audience-code', { aud: 'another-client' });
  const wrongAudience = await fetch(context.baseUrl + '/auth/callback?code=wrong-audience-code&state=' + state, {
    redirect: 'manual', headers: requestHeaders(jar)
  });
  assert.equal(wrongAudience.status, 400);
});

test('AUTH HTTP: expired OIDC transaction is rejected', async t => {
  let time = 100000;
  const context = await startApp({ clock: () => time });
  t.after(context.close);
  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders({}) });
  const jar = mergeCookies({}, begin);
  const state = new URL(begin.headers.get('location')).searchParams.get('state');
  context.provider.issue('expired-transaction-code');
  time += 10 * 60 * 1000 + 1;
  const response = await fetch(context.baseUrl + '/auth/callback?code=expired-transaction-code&state=' + state, {
    redirect: 'manual', headers: requestHeaders(jar)
  });
  assert.equal(response.status, 400);
});

test('AUTH HTTP: secure session and CSRF cookies have protected attributes', async t => {
  const context = await startApp();
  t.after(context.close);
  const loggedIn = await login(context);
  const response = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(loggedIn.jar) });
  assert.equal(response.status, 200);
  assert.ok((await response.json()).csrfToken);
  const cookies = loggedIn.callback.headers.getSetCookie().concat(response.headers.getSetCookie());
  const sessionCookie = cookies.find(value => value.startsWith(context.env.SESSION_COOKIE_NAME + '='));
  const csrfCookie = cookies.find(value => value.startsWith('__Host-shopledger.csrf='));
  for (const entry of [sessionCookie, csrfCookie]) {
    assert.ok(entry);
    assert.match(entry, /; Secure/i);
    assert.match(entry, /; HttpOnly/i);
    assert.match(entry, /; SameSite=Lax/i);
    assert.match(entry, /; Path=\//i);
  }
});

test('AUTH HTTP: CSRF token is session-bound, rotates on login, and logout revokes session', async t => {
  const context = await startApp();
  t.after(context.close);
  const firstLogin = await login(context);
  let jar = firstLogin.jar;
  const csrfBefore = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(jar) });
  const oldToken = (await csrfBefore.json()).csrfToken;
  jar = mergeCookies(jar, csrfBefore);

  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders(jar) });
  jar = mergeCookies(jar, begin);
  const state = new URL(begin.headers.get('location')).searchParams.get('state');
  context.provider.issue('csrf-rotation-code');
  const callback = await fetch(context.baseUrl + '/auth/callback?code=csrf-rotation-code&state=' + state, {
    redirect: 'manual', headers: requestHeaders(jar)
  });
  jar = mergeCookies(jar, callback);
  assert.equal(callback.status, 303);

  const csrfAfter = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(jar) });
  const newToken = (await csrfAfter.json()).csrfToken;
  jar = mergeCookies(jar, csrfAfter);
  assert.notEqual(newToken, oldToken);

  const rejected = await fetch(context.baseUrl + '/auth/logout', {
    method: 'POST', headers: requestHeaders(jar, { 'x-csrf-token': oldToken })
  });
  assert.equal(rejected.status, 403);

  const logout = await fetch(context.baseUrl + '/auth/logout', {
    method: 'POST', headers: requestHeaders(jar, { 'x-csrf-token': newToken })
  });
  assert.equal(logout.status, 204);
  const afterLogout = await fetch(context.baseUrl + '/auth/me', { headers: requestHeaders(jar) });
  assert.equal(afterLogout.status, 401);
});

test('AUTH HTTP: idle expiration invalidates a session', async t => {
  let time = 100000;
  const context = await startApp({
    clock: () => time,
    env: { SESSION_IDLE_TIMEOUT_MS: '1000', SESSION_ABSOLUTE_TIMEOUT_MS: '5000' }
  });
  t.after(context.close);
  const result = await login(context);
  const before = await fetch(context.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(before.status, 200);
  time += 1001;
  const after = await fetch(context.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(after.status, 401);
});

test('AUTH HTTP: absolute expiration wins despite continued activity', async t => {
  let time = 100000;
  const context = await startApp({
    clock: () => time,
    env: { SESSION_IDLE_TIMEOUT_MS: '1000', SESSION_ABSOLUTE_TIMEOUT_MS: '2000' }
  });
  t.after(context.close);
  const result = await login(context);
  for (let index = 0; index < 3; index += 1) {
    time += 600;
    const response = await fetch(context.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
    assert.equal(response.status, index < 3 && time - 100000 < 2000 ? 200 : 401);
  }
  time += 201;
  const expired = await fetch(context.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(expired.status, 401);
});

test('AUTH HTTP: changing authorization epoch revokes existing sessions', async t => {
  const sharedSessionStore = new session.MemoryStore();
  const sharedStateStore = createMemorySessionStateStore();
  const first = await startApp({ sessionStore: sharedSessionStore, sessionStateStore: sharedStateStore });
  t.after(first.close);
  const result = await login(first);
  const authenticated = await fetch(first.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(authenticated.status, 200);

  const second = await startApp({
    sessionStore: sharedSessionStore,
    sessionStateStore: sharedStateStore,
    env: { AUTHZ_EPOCH: 'phase2-revoked-epoch' }
  });
  t.after(second.close);
  const revoked = await fetch(second.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(revoked.status, 401);
});

test('AUTH HTTP: per-subject role version changes revoke only the old subject session', async t => {
  const sharedSessionStore = new session.MemoryStore();
  const sharedStateStore = createMemorySessionStateStore();
  const first = await startApp({ sessionStore: sharedSessionStore, sessionStateStore: sharedStateStore });
  t.after(first.close);
  const result = await login(first);
  const second = await startApp({
    sessionStore: sharedSessionStore,
    sessionStateStore: sharedStateStore,
    env: { SHOPLEDGER_SUBJECT_AUTHZ_VERSIONS_JSON: JSON.stringify({ 'google-admin-sub': 'role-change-2' }) }
  });
  t.after(second.close);
  const revoked = await fetch(second.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(revoked.status, 401);
});

test('AUTH HTTP: changed server role mapping invalidates the subject session', async t => {
  const sharedSessionStore = new session.MemoryStore();
  const sharedStateStore = createMemorySessionStateStore();
  const first = await startApp({ sessionStore: sharedSessionStore, sessionStateStore: sharedStateStore });
  t.after(first.close);
  const result = await login(first);
  const changedRoleMap = JSON.stringify({ 'google-admin-sub': ['Manager'], 'google-cashier-sub': ['Cashier'], 'google-customer-sub': ['Customer'] });
  const second = await startApp({
    sessionStore: sharedSessionStore,
    sessionStateStore: sharedStateStore,
    env: { SHOPLEDGER_ROLE_MAP_JSON: changedRoleMap }
  });
  t.after(second.close);
  const revoked = await fetch(second.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(revoked.status, 401);
});

test('AUTH HTTP: disabled subject cannot establish an authenticated session', async t => {
  const context = await startApp({ env: { SHOPLEDGER_DISABLED_SUBJECTS_JSON: JSON.stringify({ 'google-admin-sub': true }) } });
  t.after(context.close);
  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders({}) });
  const jar = mergeCookies({}, begin);
  const state = new URL(begin.headers.get('location')).searchParams.get('state');
  context.provider.issue('disabled-subject-code');
  const response = await fetch(context.baseUrl + '/auth/callback?code=disabled-subject-code&state=' + state, {
    redirect: 'manual', headers: requestHeaders(jar)
  });
  assert.equal(response.status, 403);
});

test('AUTH HTTP: disabling a mapped subject invalidates its existing session', async t => {
  const sharedSessionStore = new session.MemoryStore();
  const sharedStateStore = createMemorySessionStateStore();
  const first = await startApp({ sessionStore: sharedSessionStore, sessionStateStore: sharedStateStore });
  t.after(first.close);
  const result = await login(first);
  const second = await startApp({
    sessionStore: sharedSessionStore,
    sessionStateStore: sharedStateStore,
    env: { SHOPLEDGER_DISABLED_SUBJECTS_JSON: JSON.stringify({ 'google-admin-sub': true }) }
  });
  t.after(second.close);
  const revoked = await fetch(second.baseUrl + '/auth/me', { headers: requestHeaders(result.jar) });
  assert.equal(revoked.status, 401);
});

test('AUTH HTTP: cross-session CSRF token and cookie reuse are rejected in both directions', async t => {
  const context = await startApp();
  t.after(context.close);
  const a = await login(context);
  const b = await login(context);
  const csrfAResponse = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(a.jar) });
  const csrfA = (await csrfAResponse.json()).csrfToken;
  const jarA = mergeCookies(a.jar, csrfAResponse);
  const csrfBResponse = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(b.jar) });
  const csrfB = (await csrfBResponse.json()).csrfToken;
  const jarB = mergeCookies(b.jar, csrfBResponse);

  const reuseAInB = await fetch(context.baseUrl + '/auth/logout', { method: 'POST', headers: requestHeaders(jarB, { 'x-csrf-token': csrfA }) });
  const reuseBInA = await fetch(context.baseUrl + '/auth/logout', { method: 'POST', headers: requestHeaders(jarA, { 'x-csrf-token': csrfB }) });
  assert.equal(reuseAInB.status, 403);
  assert.equal(reuseBInA.status, 403);
});

test('AUTH HTTP: mismatched CSRF cookie and header across sessions are rejected', async t => {
  const context = await startApp();
  t.after(context.close);
  const a = await login(context);
  const b = await login(context);
  const responseA = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(a.jar) });
  const tokenA = (await responseA.json()).csrfToken;
  const jarA = mergeCookies(a.jar, responseA);
  const responseB = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(b.jar) });
  const tokenB = (await responseB.json()).csrfToken;
  const jarB = mergeCookies(b.jar, responseB);
  const mixed = Object.assign({}, jarB, { '__Host-shopledger.csrf': jarA['__Host-shopledger.csrf'] });
  const rejected = await fetch(context.baseUrl + '/auth/logout', { method: 'POST', headers: requestHeaders(mixed, { 'x-csrf-token': tokenA }) });
  assert.equal(rejected.status, 403);
  const reverseMixed = Object.assign({}, jarA, { '__Host-shopledger.csrf': jarB['__Host-shopledger.csrf'] });
  const reverse = await fetch(context.baseUrl + '/auth/logout', { method: 'POST', headers: requestHeaders(reverseMixed, { 'x-csrf-token': tokenB }) });
  assert.equal(reverse.status, 403);
});

test('AUTH HTTP: missing, malformed, and stale CSRF values are rejected', async t => {
  const context = await startApp();
  t.after(context.close);
  const first = await login(context);
  const csrfResponse = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(first.jar) });
  const token = (await csrfResponse.json()).csrfToken;
  const withCsrf = mergeCookies(first.jar, csrfResponse);
  const noCookie = Object.assign({}, first.jar);
  delete noCookie['__Host-shopledger.csrf'];
  const cases = [
    { jar: noCookie, header: token },
    { jar: withCsrf, header: undefined },
    { jar: withCsrf, header: 'malformed' }
  ];
  for (const item of cases) {
    const headers = requestHeaders(item.jar);
    if (item.header !== undefined) headers['x-csrf-token'] = item.header;
    const response = await fetch(context.baseUrl + '/auth/logout', { method: 'POST', headers });
    assert.equal(response.status, 403);
  }

  const begin = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders(withCsrf) });
  const state = new URL(begin.headers.get('location')).searchParams.get('state');
  context.provider.issue('stale-csrf-rotation-code');
  const callback = await fetch(context.baseUrl + '/auth/callback?code=stale-csrf-rotation-code&state=' + state, {
    redirect: 'manual', headers: requestHeaders(mergeCookies(withCsrf, begin))
  });
  const rotatedJar = mergeCookies(mergeCookies(withCsrf, begin), callback);
  const stale = await fetch(context.baseUrl + '/auth/logout', { method: 'POST', headers: requestHeaders(rotatedJar, { 'x-csrf-token': token }) });
  assert.equal(stale.status, 403);
});

test('AUTH HTTP: logout invalidates the session-bound CSRF token', async t => {
  const context = await startApp();
  t.after(context.close);
  const result = await login(context);
  const csrfResponse = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(result.jar) });
  const token = (await csrfResponse.json()).csrfToken;
  const jar = mergeCookies(result.jar, csrfResponse);
  const logout = await fetch(context.baseUrl + '/auth/logout', { method: 'POST', headers: requestHeaders(jar, { 'x-csrf-token': token }) });
  assert.equal(logout.status, 204);
  const replay = await fetch(context.baseUrl + '/auth/logout', { method: 'POST', headers: requestHeaders(jar, { 'x-csrf-token': token }) });
  assert.equal(replay.status, 401);
});

test('AUTH HTTP: a request already in flight cannot resurrect a session after logout', async t => {
  const baseStore = createMemorySessionStateStore();
  const sessionStore = new session.MemoryStore();
  let sessionWrites = 0;
  const originalSet = sessionStore.set.bind(sessionStore);
  sessionStore.set = function (sid, value, callback) {
    sessionWrites += 1;
    return originalSet(sid, value, callback);
  };
  let releaseCheck;
  let delayed = false;
  let armed = false;
  const inFlight = new Promise(resolve => { releaseCheck = resolve; });
  const stateStore = {
    register: (...args) => baseStore.register(...args),
    revoke: (...args) => baseStore.revoke(...args),
    async checkAndTouch(...args) {
      const valid = await baseStore.checkAndTouch(...args);
      if (valid && armed && !delayed) {
        delayed = true;
        await inFlight;
      }
      return valid;
    }
  };
  const context = await startApp({ sessionStateStore: stateStore, sessionStore });
  t.after(context.close);
  const result = await login(context);
  const csrfResponse = await fetch(context.baseUrl + '/auth/csrf', { headers: requestHeaders(result.jar) });
  const token = (await csrfResponse.json()).csrfToken;
  const jar = mergeCookies(result.jar, csrfResponse);
  armed = true;
  const staleRequest = fetch(context.baseUrl + '/auth/me', { headers: requestHeaders(jar) });
  await new Promise(resolve => setTimeout(resolve, 20));
  const logout = await fetch(context.baseUrl + '/auth/logout', { method: 'POST', headers: requestHeaders(jar, { 'x-csrf-token': token }) });
  assert.equal(logout.status, 204);
  const writesAfterLogout = sessionWrites;
  releaseCheck();
  await staleRequest;
  assert.equal(sessionWrites, writesAfterLogout, 'the stale response must not save an Express session after revocation');
  const after = await fetch(context.baseUrl + '/auth/me', { headers: requestHeaders(jar) });
  assert.equal(after.status, 401);
});

test('AUTH CONFIG: known weak or placeholder session secrets are rejected', () => {
  for (const secret of [
    'change-me-change-me-change-me-change-me',
    'your-session-secret-value-never-use-this',
    'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    '01234567890123456789012345678901'
  ]) {
    assert.throws(() => loadAuthConfig(baseEnv({ SESSION_SECRET: secret })), /SESSION_SECRET/);
  }
});

test('AUTH RUNTIME: production Redis startup fails closed and errors are redacted', async () => {
  const env = baseEnv({ NODE_ENV: 'production', SESSION_STORE_DRIVER: 'redis', REDIS_URL: 'rediss://redis.example.test:6379' });
  const config = loadAuthConfig(env);
  const logged = [];
  const redis = {
    createClient() {
      return { on() {}, async connect() { throw new Error('redis://username:password@secret-host'); } };
    }
  };
  await assert.rejects(createRuntimeResources(config, { redis, logger: { error: line => logged.push(line) } }));
  assert.equal(logged.length, 1);
  assert.deepEqual(JSON.parse(logged[0]), { event: 'auth_redis_startup_error', severity: 'error' });
  assert.doesNotMatch(logged[0], /username|password|secret-host/);
});

test('AUTH HTTP: login endpoint is rate limited', async t => {
  const context = await startApp({ env: { LOGIN_RATE_MAX: '1', LOGIN_RATE_WINDOW_MS: '60000' } });
  t.after(context.close);
  const first = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders({}) });
  const second = await fetch(context.baseUrl + '/auth/login', { redirect: 'manual', headers: requestHeaders({}) });
  assert.equal(first.status, 302);
  assert.equal(second.status, 429);
  assert.deepEqual(await second.json(), { error: 'Too many authentication requests' });
});

test('AUTH CONFIG: missing production OIDC and Redis settings fail closed', () => {
  assert.throws(() => loadAuthConfig({ NODE_ENV: 'production' }), /Invalid authentication configuration/);
  assert.throws(() => loadAuthConfig({}), /NODE_ENV/);
  assert.throws(() => loadAuthConfig(baseEnv({
    NODE_ENV: 'production',
    SESSION_STORE_DRIVER: 'redis',
    REDIS_URL: ''
  })), /REDIS_URL/);
});

test('AUTH CONFIG: test adapters cannot be injected into production', async () => {
  const env = baseEnv({
    NODE_ENV: 'production',
    PUBLIC_BASE_URL: 'https://shopledger.test',
    GOOGLE_OIDC_REDIRECT_URI: 'https://shopledger.test/auth/callback',
    SESSION_STORE_DRIVER: 'redis',
    REDIS_URL: 'rediss://redis.example.test:6379'
  });
  await assert.rejects(
    createApp({ env, oidcProvider: fakeOidcProvider(() => Date.now()) }),
    /restricted to test mode/
  );
});

test('AUTH CONFIG: weak secrets, untrusted role values, and production memory sessions are rejected', () => {
  assert.throws(() => loadAuthConfig(baseEnv({ SESSION_SECRET: 'short' })), /SESSION_SECRET/);
  assert.throws(() => loadAuthConfig(baseEnv({ SESSION_COOKIE_NAME: 'shopledger.sid' })), /SESSION_COOKIE_NAME/);
  assert.throws(() => loadAuthConfig(baseEnv({
    SHOPLEDGER_ROLE_MAP_JSON: '{"anyone":["Root"]}',
    SHOPLEDGER_CUSTOMER_MAP_JSON: '{}'
  })), /SHOPLEDGER_ROLE_MAP_JSON/);
  assert.throws(() => loadAuthConfig(baseEnv({
    NODE_ENV: 'production',
    PUBLIC_BASE_URL: 'https://shopledger.test',
    GOOGLE_OIDC_REDIRECT_URI: 'https://shopledger.test/auth/callback',
    SESSION_STORE_DRIVER: 'memory'
  })), /SESSION_STORE_DRIVER/);
});

test('AUTH OIDC ADAPTER: uses authorization code, state, nonce, and S256 PKCE checks', async () => {
  let authorizationParameters;
  let grantChecks;
  const clientConfig = { serverMetadata: () => ({ supportsPKCE: () => true }) };
  const client = {
    async discovery(issuer, clientId, clientSecret) {
      assert.equal(issuer.href, 'https://accounts.google.com/');
      assert.equal(clientId, 'shopledger-test-client');
      assert.equal(clientSecret, baseEnv().GOOGLE_OIDC_CLIENT_SECRET);
      return clientConfig;
    },
    randomState: () => 'adapter-state',
    randomNonce: () => 'adapter-nonce',
    randomPKCECodeVerifier: () => 'adapter-verifier',
    async calculatePKCECodeChallenge(verifier) {
      assert.equal(verifier, 'adapter-verifier');
      return 'adapter-challenge';
    },
    buildAuthorizationUrl(config, parameters) {
      assert.equal(config, clientConfig);
      authorizationParameters = parameters;
      return new URL('https://accounts.google.test/authorize');
    },
    async authorizationCodeGrant(config, callbackUrl, checks) {
      assert.equal(config, clientConfig);
      assert.equal(callbackUrl.searchParams.get('code'), 'adapter-code');
      grantChecks = checks;
      return { claims: () => ({ sub: 'verified-subject' }) };
    }
  };
  const config = loadAuthConfig(baseEnv());
  const provider = await createGoogleOidcProvider(config, async () => client);
  const transaction = await provider.begin();

  assert.equal(authorizationParameters.response_type, 'code');
  assert.equal(authorizationParameters.state, 'adapter-state');
  assert.equal(authorizationParameters.nonce, 'adapter-nonce');
  assert.equal(authorizationParameters.code_challenge, 'adapter-challenge');
  assert.equal(authorizationParameters.code_challenge_method, 'S256');
  assert.equal(transaction.codeVerifier, 'adapter-verifier');

  const claims = await provider.verifyCallback(
    'https://shopledger.test/auth/callback?code=adapter-code&state=adapter-state',
    transaction
  );
  assert.equal(claims.sub, 'verified-subject');
  assert.equal(grantChecks.expectedState, 'adapter-state');
  assert.equal(grantChecks.expectedNonce, 'adapter-nonce');
  assert.equal(grantChecks.pkceCodeVerifier, 'adapter-verifier');
  assert.equal(grantChecks.idTokenExpected, true);
});
