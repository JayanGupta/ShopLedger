'use strict';

const net = require('node:net');
const crypto = require('node:crypto');
const { test: base, expect } = require('@playwright/test');
const harnessModule = require('../../../scripts/local-browser-test');
const LoginPage = require('../pages/login.page');
const AppNavigation = require('../pages/app-navigation.page');

const ROLE_IDENTITIES = Object.freeze(harnessModule.IDENTITIES.map(identity => Object.freeze({
  role: identity.role,
  code: identity.code,
  subject: identity.subject
})));
const ROLE_NAMES = Object.freeze(ROLE_IDENTITIES.map(identity => identity.role));

function findIdentity(role) {
  return ROLE_IDENTITIES.find(identity => identity.role === role) || null;
}

async function nextLoopbackPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const port = address && typeof address === 'object' ? address.port : null;
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  });
  if (!port) throw new Error('Could not select an available loopback port');
  return port;
}

const test = base.extend({
  role: [null, { option: true }],

  roleIdentity: async ({ role }, use) => {
    if (role !== null && !findIdentity(role)) {
      throw new Error('Unknown local test role: ' + role);
    }
    await use(findIdentity(role));
  },

  harness: async ({}, use) => {
    const certificateFile = process.env.SHOPLEDGER_TEST_TLS_CERT_FILE;
    const keyFile = process.env.SHOPLEDGER_TEST_TLS_KEY_FILE;
    if (!certificateFile || !keyFile) {
      throw new Error('Set SHOPLEDGER_TEST_TLS_CERT_FILE and SHOPLEDGER_TEST_TLS_KEY_FILE to a valid, browser-trusted 127.0.0.1 certificate and key');
    }

    const port = await nextLoopbackPort();
    const harness = await harnessModule.createLocalBrowserHarness({
      env: {
        NODE_ENV: 'test',
        SHOPLEDGER_TEST_TLS_CERT_FILE: certificateFile,
        SHOPLEDGER_TEST_TLS_KEY_FILE: keyFile,
        SHOPLEDGER_LOCAL_BROWSER_PORT: String(port)
      },
      port
    });
    try {
      await use(harness);
    } finally {
      await harness.close();
    }
  },

  loginPage: async ({ page, harness }, use) => {
    await use(new LoginPage(page, harness.url));
  },

  appNavigation: async ({ page }, use) => {
    await use(new AppNavigation(page));
  },

  signInAs: async ({ loginPage }, use) => {
    await use(role => loginPage.signInAs(role));
  },

  authenticated: async ({ role, signInAs }, use) => {
    if (role) await signInAs(role);
    await use(role ? { role, identity: findIdentity(role) } : null);
  },

  api: async ({ page, harness }, use) => {
    // Shares the browser context's cookie jar; TLS verification stays enabled.
    const request = page.request;
    const resolve = path => new URL(path, harness.url).toString();
    await use({
      get: (path, options) => request.get(resolve(path), options),
      post: (path, options = {}) => {
        const headers = Object.assign({}, options.headers || {});
        if (!Object.prototype.hasOwnProperty.call(headers, 'Idempotency-Key') && (path === '/api/orders' || path.includes('/settle'))) headers['Idempotency-Key'] = 'pw-' + crypto.randomUUID();
        return request.post(resolve(path), Object.assign({}, options, { headers }));
      },
      fetch: (path, options) => request.fetch(resolve(path), options)
    });
  }
});

module.exports = {
  test,
  expect,
  ROLE_IDENTITIES,
  ROLE_NAMES,
  findIdentity
};
