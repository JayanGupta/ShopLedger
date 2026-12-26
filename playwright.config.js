'use strict';

const { defineConfig } = require('@playwright/test');
const path = require('node:path');

const artifactRoot = path.resolve(
  process.env.SHOPLEDGER_PLAYWRIGHT_ARTIFACT_DIR ||
  path.join(__dirname, 'playwright-artifacts', 'run-' + Date.now() + '-' + process.pid)
);

module.exports = defineConfig({
  testDir: './tests/e2e',
  testMatch: '**/*.spec.js',
  fullyParallel: false,
  workers: 1,
  retries: 1,
  timeout: 45_000,
  expect: {
    timeout: 10_000
  },
  outputDir: path.join(artifactRoot, 'test-results'),
  reporter: [
    ['list'],
    ['html', { outputFolder: path.join(artifactRoot, 'playwright-report'), open: 'never' }]
  ],
  use: {
    browserName: 'chromium',
    screenshot: 'only-on-failure',
    trace: 'on-first-retry'
  }
});
