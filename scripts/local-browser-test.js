'use strict';

var crypto = require('node:crypto');
var fs = require('node:fs');
var https = require('node:https');
var tls = require('node:tls');
var session = require('express-session');
var createMemorySessionStateStore = require('../lib/auth/sessionState').createMemorySessionStateStore;
var FAKE_TRANSACTION_TTL_MS = 10 * 60 * 1000;
var MAX_PENDING_FAKE_TRANSACTIONS = 100;

var IDENTITIES = Object.freeze([
  Object.freeze({ role: 'Customer', code: 'local-test-customer-code', subject: 'local-test-customer-subject' }),
  Object.freeze({ role: 'Cashier', code: 'local-test-cashier-code', subject: 'local-test-cashier-subject' }),
  Object.freeze({ role: 'Finance', code: 'local-test-finance-code', subject: 'local-test-finance-subject' }),
  Object.freeze({ role: 'Manager', code: 'local-test-manager-code', subject: 'local-test-manager-subject' }),
  Object.freeze({ role: 'Administrator', code: 'local-test-admin-code', subject: 'local-test-admin-subject' })
]);

function fail(message) {
  throw new Error('Local browser harness: ' + message);
}

function selectedPort(env) {
  var raw = env.SHOPLEDGER_LOCAL_BROWSER_PORT;
  if (raw === undefined || raw === '') return 4173;
  var port = Number(raw);
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) fail('port must be an integer from 1 to 65535');
  return port;
}

function validateTlsMaterial(certificatePem, privateKeyPem, dependencies, currentTime) {
  dependencies = dependencies || {};
  currentTime = currentTime === undefined ? Date.now() : currentTime;
  var certificate;
  try {
    certificate = (dependencies.createCertificate || function (pem) {
      return new crypto.X509Certificate(pem);
    })(certificatePem);
  } catch (_) {
    fail('TLS certificate or private key is missing, unreadable, or invalid');
  }

  if (!certificate || typeof certificate.checkIP !== 'function' || !certificate.checkIP('127.0.0.1') ||
      !Number.isFinite(Date.parse(certificate.validFrom)) || !Number.isFinite(Date.parse(certificate.validTo)) ||
      Date.parse(certificate.validFrom) > currentTime || Date.parse(certificate.validTo) <= currentTime) {
    fail('TLS certificate must be currently valid for 127.0.0.1');
  }

  try {
    (dependencies.createSecureContext || tls.createSecureContext)({ cert: certificatePem, key: privateKeyPem });
  } catch (_) {
    fail('TLS private key does not match the certificate or is invalid');
  }
  return { cert: certificatePem, key: privateKeyPem };
}

function readTlsOptions(env) {
  var certFile = env.SHOPLEDGER_TEST_TLS_CERT_FILE;
  var keyFile = env.SHOPLEDGER_TEST_TLS_KEY_FILE;
  if (typeof certFile !== 'string' || !certFile.trim() || typeof keyFile !== 'string' || !keyFile.trim()) {
    fail('SHOPLEDGER_TEST_TLS_CERT_FILE and SHOPLEDGER_TEST_TLS_KEY_FILE are required');
  }

  var certificatePem;
  var privateKeyPem;
  try {
    certificatePem = fs.readFileSync(certFile);
    privateKeyPem = fs.readFileSync(keyFile);
  } catch (_) {
    fail('TLS certificate or private key is missing, unreadable, or invalid');
  }
  return validateTlsMaterial(certificatePem, privateKeyPem);
}

function makeAuthEnvironment(port) {
  var roleMap = Object.create(null);
  var customerMap = Object.create(null);
  IDENTITIES.forEach(function (identity) {
    roleMap[identity.subject] = [identity.role];
    if (identity.role === 'Customer') customerMap[identity.subject] = 41;
  });

  return {
    NODE_ENV: 'test',
    PORT: String(port),
    PUBLIC_BASE_URL: 'https://127.0.0.1:' + port,
    GOOGLE_OIDC_ISSUER: 'https://accounts.google.com',
    GOOGLE_OIDC_CLIENT_ID: 'shopledger-local-browser-test',
    GOOGLE_OIDC_CLIENT_SECRET: 'local fake provider only; not a credential',
    GOOGLE_OIDC_REDIRECT_URI: 'https://127.0.0.1:' + port + '/auth/callback',
    GOOGLE_OIDC_SCOPES: 'openid email profile',
    SHOPLEDGER_ROLE_MAP_JSON: JSON.stringify(roleMap),
    SHOPLEDGER_CUSTOMER_MAP_JSON: JSON.stringify(customerMap),
    SHOPLEDGER_SUBJECT_AUTHZ_VERSIONS_JSON: '{}',
    SHOPLEDGER_DISABLED_SUBJECTS_JSON: '{}',
    SESSION_SECRET: crypto.randomBytes(48).toString('base64url'),
    SESSION_STORE_DRIVER: 'memory',
    REDIS_URL: '',
    SESSION_COOKIE_NAME: '__Host-shopledger.sid',
    SESSION_IDLE_TIMEOUT_MS: '60000',
    SESSION_ABSOLUTE_TIMEOUT_MS: '600000',
    TRUST_PROXY_HOPS: '0',
    LOGIN_RATE_WINDOW_MS: '60000',
    LOGIN_RATE_MAX: '100',
    AUTHZ_EPOCH: 'local-browser-test'
  };
}

function createFakeOidcProvider(config, options) {
  options = options || {};
  var pending = new Map();
  var codeToIdentity = new Map();
  var now = options.now || Date.now;
  var maxPending = options.maxPending === undefined ? MAX_PENDING_FAKE_TRANSACTIONS : options.maxPending;
  IDENTITIES.forEach(function (identity) { codeToIdentity.set(identity.code, identity); });

  function cleanupExpired() {
    var currentTime = now();
    pending.forEach(function (transaction, state) {
      if (transaction.createdAt > currentTime || currentTime - transaction.createdAt > FAKE_TRANSACTION_TTL_MS) {
        pending.delete(state);
      }
    });
    return currentTime;
  }

  return {
    async begin() {
      var createdAt = cleanupExpired();
      if (!Number.isSafeInteger(maxPending) || maxPending < 1 || pending.size >= maxPending) {
        throw new Error('Fake OIDC transaction capacity reached');
      }
      var transaction = {
        state: crypto.randomBytes(24).toString('base64url'),
        nonce: crypto.randomBytes(24).toString('base64url'),
        codeVerifier: crypto.randomBytes(32).toString('base64url')
      };
      pending.set(transaction.state, {
        nonce: transaction.nonce,
        codeVerifier: transaction.codeVerifier,
        createdAt: createdAt
      });
      transaction.url = config.publicBaseUrl + '/__local-test-idp?state=' + encodeURIComponent(transaction.state);
      return transaction;
    },

    identitiesForState(state) {
      cleanupExpired();
      if (!pending.has(state)) return [];
      return IDENTITIES.map(function (identity) { return { role: identity.role, code: identity.code }; });
    },

    close() {
      pending.clear();
    },

    async verifyCallback(callbackUrl, transaction) {
      var currentTime = cleanupExpired();
      var url = new URL(callbackUrl);
      var state = url.searchParams.get('state');
      var code = url.searchParams.get('code');
      var expected = pending.get(state);
      var identity = codeToIdentity.get(code);
      if (!expected || !identity || state !== transaction.state || expected.nonce !== transaction.nonce ||
          expected.codeVerifier !== transaction.codeVerifier || expected.createdAt > currentTime ||
          currentTime - expected.createdAt > FAKE_TRANSACTION_TTL_MS) {
        throw new Error('Fake OIDC grant rejected');
      }
      pending.delete(state);
      return {
        iss: config.issuer,
        aud: config.clientId,
        exp: Math.floor((currentTime + 5 * 60 * 1000) / 1000),
        nonce: expected.nonce,
        sub: identity.subject
      };
    }
  };
}

function createFakeBusinessStore() {
  var data = {
    nextOrderId: 203,
    nextSettlementId: 2,
    products: [
      { id: 1, sku: 'LOCAL-DEMO-1', name: 'Fake Demo Rice', category: 'Demo', unit: 'kg', hsn: '1006', price: 100, stock: 20, reserved: 0, reorderLevel: 2 }
    ],
    customers: [
      { id: 41, name: 'Fake Customer One', phone: '0000000001', type: 'Retail', gstin: '', creditLimit: 5000, openingBalance: 0, totalBilled: 100, totalSettled: 0 },
      { id: 42, name: 'Fake Customer Two', phone: '0000000002', type: 'Retail', gstin: '', creditLimit: 5000, openingBalance: 0, totalBilled: 100, totalSettled: 0 }
    ],
    orders: [
      { id: 201, date: '2026-01-02', customer: 'Fake Customer One', customerId: 41, paymentMode: 'cash', status: 'completed', items: [{ id: 1, sku: 'LOCAL-DEMO-1', name: 'Fake Demo Rice', hsn: '1006', price: 100, qty: 1 }], subtotal: 100, discount: 0, tax: 5, total: 105 },
      { id: 202, date: '2026-01-01', customer: 'Fake Customer Two', customerId: 42, paymentMode: 'cash', status: 'completed', items: [{ id: 1, sku: 'LOCAL-DEMO-1', name: 'Fake Demo Rice', hsn: '1006', price: 100, qty: 1 }], subtotal: 100, discount: 0, tax: 5, total: 105 }
    ],
    settlements: [{ id: 1, customerId: 41, customerName: 'Fake Customer One', date: '2026-01-02', amount: 25, mode: 'upi', note: 'Temporary test record' }],
    auditLog: []
  };
  return {
    data: data,
    reads: 0,
    writes: 0,
    read: function () { this.reads += 1; return data; },
    write: function (nextData) { this.writes += 1; data = nextData; this.data = nextData; },
    appendAudit: function (db, action, details) { db.auditLog.push({ action: action, details: details }); }
  };
}

function listen(server, port) {
  return new Promise(function (resolve, reject) {
    function onError(error) {
      server.removeListener('listening', onListening);
      reject(error);
    }
    function onListening() {
      server.removeListener('error', onError);
      resolve();
    }
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '127.0.0.1');
  });
}

function closeServer(server) {
  return new Promise(function (resolve, reject) {
    if (!server.listening) return resolve();
    server.close(function (error) { return error ? reject(error) : resolve(); });
    if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
  });
}

async function startHarness(options, tlsOptions, serverFactory) {
  options = options || {};
  var sourceEnv = options.env || process.env;
  if (sourceEnv.NODE_ENV !== 'test') fail('NODE_ENV must be test; refusing to start');

  var port = options.port === undefined ? selectedPort(sourceEnv) : options.port;
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) fail('port must be an integer from 1 to 65535');
  var env = makeAuthEnvironment(port);
  var createApp = require('../server');
  var oidcProvider = createFakeOidcProvider({
    publicBaseUrl: env.PUBLIC_BASE_URL,
    issuer: env.GOOGLE_OIDC_ISSUER,
    clientId: env.GOOGLE_OIDC_CLIENT_ID
  });
  var businessStore = createFakeBusinessStore();
  var app = await createApp({
    env: env,
    oidcProvider: oidcProvider,
    sessionStore: new session.MemoryStore(),
    sessionStateStore: createMemorySessionStateStore(),
    businessStore: businessStore
  });

  app.get('/__local-test-idp', function (req, res) {
    var state = typeof req.query.state === 'string' ? req.query.state : '';
    var choices = oidcProvider.identitiesForState(state);
    if (!choices.length) return res.status(400).type('text').send('Fake login transaction unavailable. Start again from ShopLedger.');
    var links = choices.map(function (identity) {
      return '<li><a href="/__local-test-idp/complete?state=' + encodeURIComponent(state) + '&amp;code=' + encodeURIComponent(identity.code) + '">Sign in as fake ' + identity.role + '</a></li>';
    }).join('');
    res.set('Cache-Control', 'no-store');
    res.set('Referrer-Policy', 'no-referrer');
    return res.type('html').send('<!doctype html><html><head><meta charset="utf-8"><title>Local fake identity provider</title></head><body><h1>Local fake identity provider</h1><p>Temporary test identities only. No Google login is used.</p><ul>' + links + '</ul></body></html>');
  });
  app.get('/__local-test-idp/complete', function (req, res) {
    var code = typeof req.query.code === 'string' ? req.query.code : '';
    var state = typeof req.query.state === 'string' ? req.query.state : '';
    return res.redirect(302, '/auth/callback?code=' + encodeURIComponent(code) + '&state=' + encodeURIComponent(state));
  });

  var server = serverFactory(tlsOptions, app);
  await listen(server, port);
  var isClosed = false;
  return {
    app: app,
    server: server,
    businessStore: businessStore,
    oidcProvider: oidcProvider,
    url: 'https://127.0.0.1:' + port + '/',
    close: async function () {
      if (isClosed) return;
      isClosed = true;
      try {
        await closeServer(server);
      } finally {
        oidcProvider.close();
        if (app.locals.closeAuthResources) await app.locals.closeAuthResources();
      }
    }
  };
}

async function createLocalBrowserHarness(options) {
  options = options || {};
  var sourceEnv = options.env || process.env;
  if (sourceEnv.NODE_ENV !== 'test') fail('NODE_ENV must be test; refusing to start');
  var port = options.port === undefined ? selectedPort(sourceEnv) : options.port;
  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) fail('port must be an integer from 1 to 65535');
  var tlsOptions = readTlsOptions(sourceEnv);
  return startHarness(Object.assign({}, options, { port: port }), tlsOptions, https.createServer);
}

async function createHarnessForTests(options, tlsOptions, serverFactory) {
  return startHarness(options, tlsOptions, serverFactory);
}

async function main() {
  var harness = await createLocalBrowserHarness();
  var stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    try {
      await harness.close();
      process.stdout.write('Local browser test server stopped.\n');
    } catch (_) {
      process.stderr.write('Local browser test server shutdown failed.\n');
      process.exitCode = 1;
    }
  }
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  process.stdout.write('ShopLedger local browser test: ' + harness.url + '\n');
  process.stdout.write('Temporary fake data only; no production database, credentials, or external identity provider is used.\n');
}

var runningUnderNodeTest = typeof process.env.NODE_TEST_CONTEXT === 'string';
if (require.main === module && !runningUnderNodeTest) {
  if (process.env.NODE_ENV !== 'test') {
    process.stderr.write('Local browser harness refused to start: set NODE_ENV=test.\n');
    process.exitCode = 1;
  } else {
    main().catch(function (error) {
      process.stderr.write((error && error.message) ? error.message + '\n' : 'Local browser harness failed to start.\n');
      process.exitCode = 1;
    });
  }
}

module.exports = {
  IDENTITIES: IDENTITIES,
  createFakeBusinessStore: createFakeBusinessStore,
  createFakeOidcProvider: createFakeOidcProvider,
  createLocalBrowserHarness: createLocalBrowserHarness,
  makeAuthEnvironment: makeAuthEnvironment,
  readTlsOptions: readTlsOptions,
  __test: {
    createHarnessForTests: createHarnessForTests,
    validateTlsMaterial: validateTlsMaterial,
    transactionTtlMs: FAKE_TRANSACTION_TTL_MS,
    maxPendingTransactions: MAX_PENDING_FAKE_TRANSACTIONS
  }
};
