'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const harnessModule = require('../scripts/local-browser-test');

function tlsPaths(overrides) {
  return Object.assign({
    NODE_ENV: 'test',
    SHOPLEDGER_TEST_TLS_CERT_FILE: path.join(os.tmpdir(), 'missing-shopledger-test-cert.pem'),
    SHOPLEDGER_TEST_TLS_KEY_FILE: path.join(os.tmpdir(), 'missing-shopledger-test-key.pem')
  }, overrides || {});
}

function fakeTlsServerFactory(records) {
  return function (tlsOptions, app) {
    const server = new EventEmitter();
    server.listening = false;
    server.listen = function (port, host) {
      records.push({ port, host, tlsOptions, app });
      server.listening = true;
      setImmediate(() => server.emit('listening'));
      return server;
    };
    server.close = function (callback) {
      server.listening = false;
      setImmediate(() => callback());
      return server;
    };
    server.closeAllConnections = function () { records.push({ closedConnections: true }); };
    return server;
  };
}

test('LOCAL BROWSER HARNESS: refuses to start outside test mode before reading TLS files', async () => {
  await assert.rejects(
    harnessModule.createLocalBrowserHarness({ env: { NODE_ENV: 'development' } }),
    /NODE_ENV must be test/
  );
  await assert.rejects(
    harnessModule.createLocalBrowserHarness({ env: { NODE_ENV: 'production' } }),
    /NODE_ENV must be test/
  );
});

test('LOCAL BROWSER HARNESS: requires both TLS certificate and private-key paths', () => {
  assert.throws(() => harnessModule.readTlsOptions({ NODE_ENV: 'test' }), /TLS_CERT_FILE and SHOPLEDGER_TEST_TLS_KEY_FILE are required/);
  assert.throws(() => harnessModule.readTlsOptions(tlsPaths()), /missing, unreadable, or invalid/);
});

test('LOCAL BROWSER HARNESS: rejects invalid TLS material without printing its contents', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-invalid-tls-'));
  const certFile = path.join(dir, 'invalid-cert.pem');
  const keyFile = path.join(dir, 'invalid-key.pem');
  fs.writeFileSync(certFile, 'not a certificate');
  fs.writeFileSync(keyFile, 'not a private key');
  try {
    assert.throws(() => harnessModule.readTlsOptions(tlsPaths({
      SHOPLEDGER_TEST_TLS_CERT_FILE: certFile,
      SHOPLEDGER_TEST_TLS_KEY_FILE: keyFile
    })), /missing, unreadable, or invalid/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

function validateSyntheticCertificate(overrides, contextValidator) {
  const now = Date.parse('2026-02-01T00:00:00Z');
  const fields = Object.assign({
    ipMatches: true,
    validFrom: '2026-01-01T00:00:00Z',
    validTo: '2026-03-01T00:00:00Z'
  }, overrides || {});
  return harnessModule.__test.validateTlsMaterial('synthetic certificate fixture', 'synthetic key fixture', {
    createCertificate(pem) {
      if (pem !== 'synthetic certificate fixture' || fields.malformed) throw new Error('fixture parse failure');
      return {
        validFrom: fields.validFrom,
        validTo: fields.validTo,
        checkIP(ip) { return ip === '127.0.0.1' && fields.ipMatches ? '127.0.0.1' : undefined; }
      };
    },
    createSecureContext: contextValidator || (() => ({}))
  }, now);
}

test('LOCAL BROWSER HARNESS: rejects a certificate without the 127.0.0.1 IP SAN', () => {
  assert.throws(() => validateSyntheticCertificate({ ipMatches: false }), /valid for 127\.0\.0\.1/);
});

test('LOCAL BROWSER HARNESS: rejects expired and not-yet-valid certificates', () => {
  assert.throws(() => validateSyntheticCertificate({ validTo: '2026-01-31T23:59:59Z' }), /valid for 127\.0\.0\.1/);
  assert.throws(() => validateSyntheticCertificate({ validFrom: '2026-02-01T00:00:01Z' }), /valid for 127\.0\.0\.1/);
});

test('LOCAL BROWSER HARNESS: rejects a mismatched private key', () => {
  assert.throws(() => validateSyntheticCertificate({}, () => { throw new Error('key mismatch'); }), /private key does not match/);
});

test('LOCAL BROWSER HARNESS: rejects malformed certificate fixture and accepts valid matching loopback material', () => {
  assert.throws(() => validateSyntheticCertificate({ malformed: true }), /missing, unreadable, or invalid/);
  let contextCreated = false;
  const valid = validateSyntheticCertificate({}, options => {
    contextCreated = options.cert === 'synthetic certificate fixture' && options.key === 'synthetic key fixture';
    return {};
  });
  assert.equal(contextCreated, true);
  assert.deepEqual(valid, { cert: 'synthetic certificate fixture', key: 'synthetic key fixture' });
});

test('LOCAL BROWSER HARNESS: exported factory cannot bypass mandatory TLS path validation', async () => {
  await assert.rejects(harnessModule.createLocalBrowserHarness({
    env: tlsPaths(),
    port: 4173,
    testTlsOptions: { cert: 'unchecked', key: 'unchecked' },
    testServerFactory: fakeTlsServerFactory([])
  }), /missing, unreadable, or invalid/);
});

test('LOCAL BROWSER HARNESS: invalid ports are rejected before app creation', async () => {
  await assert.rejects(harnessModule.createLocalBrowserHarness({
    env: tlsPaths({ SHOPLEDGER_LOCAL_BROWSER_PORT: '70000' })
  }), /port must be an integer/);
});

test('LOCAL BROWSER HARNESS: binds only to loopback and closes cleanly', async () => {
  const records = [];
  const harness = await harnessModule.__test.createHarnessForTests({
    env: tlsPaths(),
    port: 4173,
  }, { cert: 'test-only certificate', key: 'test-only private key' }, fakeTlsServerFactory(records));
  assert.equal(harness.url, 'https://127.0.0.1:4173/');
  assert.equal(records[0].host, '127.0.0.1');
  assert.equal(records[0].port, 4173);
  assert.equal(records[0].app.get('trust proxy'), false);
  const pending = await harness.oidcProvider.begin();
  await harness.close();
  await harness.close();
  assert.ok(records.some(record => record.closedConnections));
  assert.equal(harness.server.listening, false);
  assert.deepEqual(harness.oidcProvider.identitiesForState(pending.state), []);
});

test('LOCAL BROWSER HARNESS: injected fake storage does not import the production store module', async () => {
  const storeModulePath = require.resolve('../lib/store');
  assert.equal(require.cache[storeModulePath], undefined);
  const harness = await harnessModule.__test.createHarnessForTests({
    env: tlsPaths(),
    port: 4173,
  }, { cert: 'test-only certificate', key: 'test-only private key' }, fakeTlsServerFactory([]));
  try {
    assert.equal(require.cache[storeModulePath], undefined);
    assert.equal(harness.businessStore.data.customers[0].name, 'Fake Customer One');
    assert.equal(harness.businessStore.reads, 0);
  } finally {
    await harness.close();
  }
});

test('LOCAL BROWSER HARNESS: fake OIDC maps five fixed codes to five fixed subjects', async () => {
  const env = harnessModule.makeAuthEnvironment(4173);
  const provider = harnessModule.createFakeOidcProvider({
    publicBaseUrl: env.PUBLIC_BASE_URL,
    issuer: env.GOOGLE_OIDC_ISSUER,
    clientId: env.GOOGLE_OIDC_CLIENT_ID
  });
  const roleMap = JSON.parse(env.SHOPLEDGER_ROLE_MAP_JSON);
  for (const identity of harnessModule.IDENTITIES) {
    const transaction = await provider.begin();
    assert.deepEqual(provider.identitiesForState(transaction.state).map(entry => entry.role), [
      'Customer', 'Cashier', 'Finance', 'Manager', 'Administrator'
    ]);
    const claims = await provider.verifyCallback(
      'https://127.0.0.1:4173/auth/callback?state=' + transaction.state + '&code=' + identity.code,
      transaction
    );
    assert.equal(claims.sub, identity.subject);
    assert.deepEqual(roleMap[claims.sub], [identity.role]);
    assert.equal(claims.iss, 'https://accounts.google.com');
    assert.equal(claims.aud, 'shopledger-local-browser-test');
    assert.equal(Object.prototype.hasOwnProperty.call(claims, 'roles'), false);
  }
});

test('LOCAL BROWSER HARNESS: invalid fake identity code is rejected and state is single-use', async () => {
  const env = harnessModule.makeAuthEnvironment(4173);
  const provider = harnessModule.createFakeOidcProvider({
    publicBaseUrl: env.PUBLIC_BASE_URL,
    issuer: env.GOOGLE_OIDC_ISSUER,
    clientId: env.GOOGLE_OIDC_CLIENT_ID
  });
  const transaction = await provider.begin();
  await assert.rejects(provider.verifyCallback(
    'https://127.0.0.1:4173/auth/callback?state=' + transaction.state + '&code=browser-chosen-admin',
    transaction
  ), /Fake OIDC grant rejected/);
  const retry = await provider.begin();
  const validCallback = 'https://127.0.0.1:4173/auth/callback?state=' + retry.state + '&code=local-test-cashier-code';
  await provider.verifyCallback(validCallback, retry);
  await assert.rejects(provider.verifyCallback(validCallback, retry), /Fake OIDC grant rejected/);
});

test('LOCAL BROWSER HARNESS: removes expired fake transactions and preserves live ones', async () => {
  let currentTime = 1000;
  const env = harnessModule.makeAuthEnvironment(4173);
  const provider = harnessModule.createFakeOidcProvider({
    publicBaseUrl: env.PUBLIC_BASE_URL,
    issuer: env.GOOGLE_OIDC_ISSUER,
    clientId: env.GOOGLE_OIDC_CLIENT_ID
  }, { now: () => currentTime, maxPending: 3 });
  const expired = await provider.begin();
  currentTime += harnessModule.__test.transactionTtlMs + 1;
  assert.deepEqual(provider.identitiesForState(expired.state), []);
  const live = await provider.begin();
  assert.equal(provider.identitiesForState(live.state).length, 5);
  await assert.rejects(provider.verifyCallback(
    'https://127.0.0.1:4173/auth/callback?state=' + expired.state + '&code=local-test-customer-code',
    expired
  ), /Fake OIDC grant rejected/);
  assert.equal(provider.identitiesForState(live.state).length, 5);
});

test('LOCAL BROWSER HARNESS: caps pending fake transactions and frees capacity after expiry', async () => {
  let currentTime = 2000;
  const env = harnessModule.makeAuthEnvironment(4173);
  const provider = harnessModule.createFakeOidcProvider({
    publicBaseUrl: env.PUBLIC_BASE_URL,
    issuer: env.GOOGLE_OIDC_ISSUER,
    clientId: env.GOOGLE_OIDC_CLIENT_ID
  }, { now: () => currentTime, maxPending: 2 });
  const first = await provider.begin();
  await provider.begin();
  await assert.rejects(provider.begin(), /capacity reached/);
  assert.equal(provider.identitiesForState(first.state).length, 5);
  currentTime += harnessModule.__test.transactionTtlMs + 1;
  assert.deepEqual(provider.identitiesForState(first.state), []);
  const replacement = await provider.begin();
  assert.equal(provider.identitiesForState(replacement.state).length, 5);
});

test('LOCAL BROWSER HARNESS: fake customer records remain distinct and mapped only to Customer', () => {
  const env = harnessModule.makeAuthEnvironment(4173);
  const roles = JSON.parse(env.SHOPLEDGER_ROLE_MAP_JSON);
  const customers = JSON.parse(env.SHOPLEDGER_CUSTOMER_MAP_JSON);
  const store = harnessModule.createFakeBusinessStore();
  assert.equal(roles['local-test-customer-subject'][0], 'Customer');
  assert.equal(customers['local-test-customer-subject'], 41);
  assert.deepEqual(store.data.customers.map(customer => customer.id), [41, 42]);
  assert.deepEqual(store.data.orders.map(order => order.customerId), [41, 42]);
});
