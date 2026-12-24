'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const store = require('../lib/store');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');
const app = require('../server');

test('invoice.computeInvoiceFigures matches ledger figures for #1001, #1002, #1004, #1007, and #1008', () => {
  const db = store.read();
  const byId = new Map(db.orders.map((o) => [o.id, o]));

  const o1001 = invoice.computeInvoiceFigures(byId.get(1001));
  assert.equal(o1001.tax, 66.9);
  assert.equal(o1001.total, 676.9);

  const o1002 = invoice.computeInvoiceFigures(byId.get(1002));
  assert.equal(o1002.discount, 102);
  assert.equal(o1002.tax, 45.9);
  assert.equal(o1002.total, 963.9);

  const o1004 = invoice.computeInvoiceFigures(byId.get(1004));
  assert.equal(o1004.discount, 150);
  assert.equal(o1004.tax, 104.5);
  assert.equal(o1004.total, 2194.5);

  const o1007 = invoice.computeInvoiceFigures(byId.get(1007));
  assert.equal(o1007.tax, 127);
  assert.equal(o1007.total, 1407);

  const o1008 = invoice.computeInvoiceFigures(byId.get(1008));
  assert.equal(o1008.tax, 90);
  assert.equal(o1008.total, 590);
});

test('reports.getGstReconciliation reports 0 mismatches across all orders in db.json', () => {
  const db = store.read();
  const recon = reports.getGstReconciliation(db);

  assert.equal(recon.totalChecked, 8);
  assert.equal(recon.mismatchCount, 0);
  assert.equal(recon.totalDelta, 0);
  for (const row of recon.rows) {
    assert.equal(row.matched, true, `expected order #${row.orderId} to match`);
    assert.equal(row.delta, 0);
  }
});

test('invoice.render omits reconciliation warning when balanced and keeps warning on real mismatch', () => {
  const db = store.read();
  const order1002 = db.orders.find((o) => o.id === 1002);

  const balancedHtml = invoice.render(order1002);
  assert.ok(!balancedHtml.includes('Accountant Reconciliation Notice'));
  assert.ok(balancedHtml.includes('₹963.90'));

  const skewedOrder = Object.assign({}, order1002, { total: 900 });
  const mismatchHtml = invoice.render(skewedOrder);
  assert.ok(mismatchHtml.includes('Accountant Reconciliation Notice'));
});

test('HTTP endpoints report 0 GST reconciliation mismatches and serve balanced invoice HTML', async () => {
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const [reconRes, dashRes, invRes] = await Promise.all([
      fetch(`http://127.0.0.1:${port}/api/reports/gst-reconciliation`),
      fetch(`http://127.0.0.1:${port}/api/reports/dashboard`),
      fetch(`http://127.0.0.1:${port}/orders/1002/invoice`)
    ]);

    assert.equal(reconRes.status, 200);
    const recon = await reconRes.json();
    assert.equal(recon.mismatchCount, 0);
    assert.equal(recon.totalDelta, 0);

    assert.equal(dashRes.status, 200);
    const dash = await dashRes.json();
    assert.equal(dash.summary.reconciliationMismatchCount, 0);
    assert.equal(dash.summary.reconciliationTotalDelta, 0);

    assert.equal(invRes.status, 200);
    const html = await invRes.text();
    assert.ok(html.includes('INV-1002'));
    assert.ok(html.includes('₹963.90'));
    assert.ok(!html.includes('Accountant Reconciliation Notice'));
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
