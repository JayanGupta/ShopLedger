'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

async function run() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shopledger-browser-'));
  process.env.SHOPLEDGER_DIR = dir;
  process.env.NODE_ENV = 'test';
  delete process.env.SHOPLEDGER_USERS;
  delete process.env.SHOPLEDGER_ORIGIN;
  for (const key of Object.keys(process.env)) if (key.startsWith('SHOPLEDGER_OIDC_')) delete process.env[key];
  const authenticated = process.argv.includes('--oidc');
  if (!authenticated) {
    const fixture = require('../data/demo.json');
    fixture.customers[0].creditLimit = 250;
    fixture.customers.push({...fixture.customers[0],id:2,name:'Second account'});
    fs.writeFileSync(path.join(dir, 'shop.json'), JSON.stringify(fixture));
  }
  const app = authenticated ? require('./identity-fixture')(dir) : require('../server');
  const server = app.listen(0, '127.0.0.1');
  let browser;
  try {
    await require('node:events').once(server,'listening');
    browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'chrome', headless:true });
    const width = Number(process.env.TEST_WIDTH || 1280);
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 1100 });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    let release;
    const hold = new Promise(resolve => { release = resolve; });
    let first = true;
    await page.route('**/api/pricing/preview', async route => {
      if (first) {
        first = false;
        await hold;
      }
      await route.continue();
    });
    await page.goto('http://127.0.0.1:' + server.address().port);
    if (authenticated) {
      await page.locator('#logout').waitFor();
      assert.match(await page.textContent('#operator'),/shop-test/);
    }
    const qty = page.locator('#qty-1');
    const request = page.waitForRequest('**/api/pricing/preview');
    await qty.fill('1');
    await qty.press('Tab');
    assert.deepEqual((await request).postDataJSON().items, [{id:1, qty:1}]);
    assert.equal(await page.locator('#products button[data-step="1"]').evaluate(el => el === document.activeElement), true);
    await qty.fill('2');
    await qty.press('Tab');
    await page.locator('#preview-total').filter({hasText:'210.00'}).waitFor();
    const late = page.waitForResponse('**/api/pricing/preview');
    release();
    await (await late).finished();
    await page.selectOption('#customer-select','1');
    await page.selectOption('#payment-mode','khata');
    assert.match(await page.textContent('#preview-total'),/210.00/);
    if (!authenticated) {
      await qty.fill('3');
      await qty.press('Tab');
      await page.click('#place');
      await page.locator('#msg.err').filter({hasText:'credit limit'}).waitFor();
      assert.equal(await qty.inputValue(), '3');
      await page.click('[data-step="-1"]');
    }
    // Commit the sale, then simulate a lost reply and retry through the real UI.
    const keys = [];
    await page.route('**/api/orders', async route => {
      keys.push(route.request().headers()['idempotency-key']);
      if (keys.length > 1) return route.continue();
      const saved = await route.fetch();
      assert.equal(saved.status(), 201);
      await route.abort();
    });
    await page.locator('#place').press('Enter');
    await page.locator('#msg.err').filter({hasText:'outcome unknown'}).waitFor();
    await page.locator('#place').press('Enter');
    await page.locator('#msg.ok').waitFor();
    assert.ok(keys[0]);
    assert.deepEqual(keys,[keys[0],keys[0]]);
    assert.equal(require('../lib/store').read().orders.length,1);
    const popup = page.waitForEvent('popup');
    await page.click('#msg a');
    const invoice = await popup;
    await invoice.waitForLoadState();
    assert.match(await invoice.textContent('body'),/210.00/);
    await require('./responsive').invoice(invoice);
    assert.ok((await invoice.pdf()).length > 1000);
    await invoice.close();
    await page.click('#tab-khata');
    if (!authenticated) {
      await page.selectOption('#settle-customer','2');
      await page.fill('#settle-amount','25');
      await page.fill('#settle-note','second payment');
      await page.click('#tab-orders');
      const refreshed = page.waitForResponse('**/api/customers');
      await page.click('#tab-khata');
      await (await refreshed).finished();
      assert.equal(await page.inputValue('#settle-customer'),'2');
      assert.equal(await page.inputValue('#settle-amount'),'25');
      await page.click('#btn-record-settlement');
      await page.locator('#khata-msg.ok').waitFor();
      assert.equal(require('../lib/store').read().settlements[0].customerId,2);
      await page.fill('#settle-amount','1');
      await page.fill('#settle-note','old draft');
    }
    await page.selectOption('#settle-customer','1');
    assert.equal(await page.inputValue('#settle-amount'),'');
    assert.equal(await page.inputValue('#settle-note'),'');
    await page.fill('#settle-amount','10.25');
    await page.click('#btn-record-settlement');
    await page.locator('#khata-msg.ok').waitFor();
    assert.match(await page.textContent('#khata-msg'),/199.75/);
    await page.click('#tab-orders');
    await page.locator('#orders button').first().click();
    await page.locator('#orders-action-msg.ok').waitFor();
    assert.equal(require('../lib/store').read().products[0].stock,20);
    await page.locator('#orders .status-pill.cancelled').waitFor();
    const cancelled = page.waitForEvent('popup');
    await page.click('#orders a');
    const cancelledInvoice = await cancelled;
    assert.match(await cancelledInvoice.textContent('body'), /CANCELLED/);
    await cancelledInvoice.close();
    await page.click('#tab-new');
    for (const [mode, status] of [['cash','completed'], ['upi','pending']]) {
      await page.click('#clear-cart');
      await page.click('[data-step="1"]');
      await page.fill('#customer','Sample buyer');
      await page.fill('#coupon','SAVE10');
      await page.click('#place');
      await page.locator('#msg.err').waitFor();
      assert.equal(await page.inputValue('#customer'),'Sample buyer');
      assert.equal(await page.inputValue('#coupon'),'SAVE10');
      await page.fill('#coupon','WELCOME');
      await page.selectOption('#payment-mode', mode);
      await page.selectOption('#order-status', status);
      await page.click('#place');
      await page.locator('#msg.ok').waitFor();
      for (const [field,value] of Object.entries({customer:'',coupon:'','payment-mode':'cash','order-status':'completed'}))
        assert.equal(await page.inputValue('#'+field),value);
      const orders = require('../lib/store').read().orders;
      assert.ok(orders.some(o => o.paymentMode === mode && o.status === status));
    }
    await page.click('#tab-audit');
    await page.locator('#recon-table tbody tr').first().waitFor();
    await page.locator('#inventory-audit-table tbody tr').first().waitFor();
    await require('./responsive').workspace(page);
    await page.click('#tab-orders');
    await page.click('#orders [data-complete-id]');
    await page.locator('#orders-action-msg').filter({hasText:'completed.'}).waitFor();
    await page.locator('#orders .status-pill.pending').waitFor({state:'detached'});
    assert.equal(require('../lib/store').read().orders.some(o=>o.status==='pending'),false);
    if (authenticated) {
      await page.click('#logout');
      await page.waitForURL('**/auth/signed-out');
      assert.match(await page.textContent('body'),/Signed out of ShopLedger/);
      assert.equal((await page.request.get('http://127.0.0.1:' + server.address().port + '/api/me')).status(),401);
      console.log('PASS Chrome: signed OIDC sign-in, authenticated writes and sign-out');
    }
    assert.deepEqual(errors,[]);
    console.log('PASS Chrome: delayed preview, keyboard checkout, invoice PDF, settlement and cancellation');
  } finally {
    if (browser) await browser.close();
    server.close();
    require('../lib/database').close();
    fs.rmSync(dir,{recursive:true});
  }
}
run().catch(err => { console.error(err); process.exitCode = 1; });
