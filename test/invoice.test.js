const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

function loadDb() {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8');
  return JSON.parse(raw);
}

test('computeInvoiceFigures matches order ledger for all non-cancelled orders', () => {
  const db = loadDb();
  for (const order of db.orders) {
    if (order.status === 'cancelled') continue;
    const calc = invoice.computeInvoiceFigures(order);
    assert.equal(calc.subtotal, order.subtotal, `Order #${order.id} subtotal`);
    assert.equal(calc.discount, order.discount, `Order #${order.id} discount`);
    assert.equal(calc.tax, order.tax, `Order #${order.id} tax`);
    assert.equal(calc.total, order.total, `Order #${order.id} total`);
    assert.equal(pricing.round2(calc.cgst + calc.sgst), calc.tax);
  }
});

test('Order #1002 (SAVE10) and #1004 (SAVE10 cap) match checkout figures', () => {
  const db = loadDb();
  const calc1002 = invoice.computeInvoiceFigures(db.orders.find((o) => o.id === 1002));
  assert.equal(calc1002.discount, 102);
  assert.equal(calc1002.tax, 45.9);
  assert.equal(calc1002.total, 963.9);

  const calc1004 = invoice.computeInvoiceFigures(db.orders.find((o) => o.id === 1004));
  assert.equal(calc1004.discount, 150);
  assert.equal(calc1004.tax, 104.5);
  assert.equal(calc1004.total, 2194.5);
});

test('Orders #1001 and #1007 use HSN slabs instead of flat 18%', () => {
  const db = loadDb();
  const calc1001 = invoice.computeInvoiceFigures(db.orders.find((o) => o.id === 1001));
  assert.equal(calc1001.rows[0].gstPercent, 18);
  assert.equal(calc1001.rows[1].gstPercent, 5);
  assert.equal(calc1001.tax, 66.9);

  const calc1007 = invoice.computeInvoiceFigures(db.orders.find((o) => o.id === 1007));
  assert.equal(calc1007.rows[0].gstPercent, 12);
  assert.equal(calc1007.rows[1].gstPercent, 5);
  assert.equal(calc1007.tax, 127);
});

test('GST reconciliation reports zero mismatches across all 8 orders', () => {
  const db = loadDb();
  const recon = reports.getGstReconciliation(db);
  assert.equal(recon.totalChecked, 8);
  assert.equal(recon.mismatchCount, 0);
  assert.equal(recon.totalDelta, 0);
});

test('rendered invoice HTML has no reconciliation warning banner for #1002', () => {
  const db = loadDb();
  const html = invoice.render(db.orders.find((o) => o.id === 1002));
  assert.ok(!html.includes('Accountant Reconciliation Notice'));
  assert.ok(html.includes('963.90'));
});
