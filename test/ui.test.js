const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const publicDir = join(__dirname, '..', 'public');
const app = readFileSync(join(publicDir, 'js', 'app.js'), 'utf8');
const page = readFileSync(join(publicDir, 'index.html'), 'utf8');

function startUI(audit) {
  const elements = new Map();
  let focused;
  function element(key) {
    if (!elements.has(key)) {
      const attributes = new Map();
      elements.set(key, {
        attributes,
        classList: { toggle() {} },
        focus() { focused = key; },
        setAttribute(name, value) { attributes.set(name, value); },
        removeAttribute(name) { attributes.delete(name); }
      });
    }
    return elements.get(key);
  }
  class Request {
    open(_method, url) { this.url = url; }
    send() {
      if (this.url !== '/api/reports/gst-reconciliation') return;
      this.status = 200;
      this.responseText = JSON.stringify(audit);
      this.onload();
    }
  }
  const document = {
    getElementById: element,
    querySelector: element,
    querySelectorAll: () => []
  };
  vm.runInNewContext(app, { document, window: {}, XMLHttpRequest: Request }, { filename: 'app.js' });
  return { element, currentFocus: () => focused };
}

test('the reconciliation button selects the audit and renders a named invoice link with one icon', () => {
  const { element, currentFocus } = startUI({
    mismatchCount: 0,
    totalChecked: 1,
    rows: [{
      orderId: 1002, date: '05/01/2022', customer: 'Sample Shop', coupon: 'SAVE10',
      ledgerSubtotal: 1020, ledgerDiscount: 102, ledgerTax: 45.9, ledgerTotal: 963.9,
      invoiceDiscount: 102, invoiceTax: 45.9, invoiceTotal: 963.9, delta: 0, matched: true
    }]
  });
  element('recon-alert-btn').onclick();
  assert.equal(element('view-audit').hidden, false);
  assert.equal(element('view-new').hidden, true);
  assert.equal(element('tab-audit').attributes.get('aria-current'), 'true');
  assert.equal(currentFocus(), 'recon-heading');
  const row = element('#recon-table tbody').innerHTML;
  assert.match(row, /<th scope="row" class="order-id"><a class="btn-link invoice-link" href="\/orders\/1002\/invoice"[^>]+aria-label="View invoice for order #1002">#1002<span class="invoice-link-icon" aria-hidden="true">&nearr;<\/span><\/a><\/th>/);
  assert.match(row, /₹1,020\.00/);
});

test('the reconciliation table and other wide tables have labelled keyboard-scrollable regions', () => {
  for (const id of ['orders', 'customers-table', 'recon-table', 'inventory-audit-table']) {
    const table = page.indexOf('<table id="' + id + '"');
    assert.notEqual(table, -1);
    const region = page.slice(page.lastIndexOf('<div', table), table);
    assert.match(region, /class="table-wrap table-wrap-pinned"/);
    assert.match(region, /role="region" aria-label="[^"]+" tabindex="0"/);
  }
});
