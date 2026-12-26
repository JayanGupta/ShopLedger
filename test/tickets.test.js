const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');
const dates = require('../lib/dates');
const orders = require('../lib/orders');
const ledger = require('../lib/ledger');
const inventory = require('../lib/inventory');

function loadDb() {
  const raw = fs.readFileSync(path.join(__dirname, '..', 'data', 'db.json'), 'utf8');
  return JSON.parse(raw);
}

// --- Ticket 1: Invoice & GST mismatch (#1) ---

test('Ticket 1: computeInvoiceFigures matches order ledger for all non-cancelled orders', () => {
  const db = loadDb();
  for (const order of db.orders) {
    if (order.status === 'cancelled') continue;
    const calc = invoice.computeInvoiceFigures(order);
    assert.equal(calc.subtotal, order.subtotal, `Order #${order.id} subtotal`);
    assert.equal(calc.discount, order.discount, `Order #${order.id} discount`);
    assert.equal(calc.tax, order.tax, `Order #${order.id} tax`);
    assert.equal(calc.total, order.total, `Order #${order.id} total`);
    assert.equal(
      pricing.round2(calc.cgst + calc.sgst),
      calc.tax,
      `Order #${order.id} cgst + sgst equals tax`
    );
  }
});

test('Ticket 1: Order #1002 (SAVE10) and #1004 (SAVE10 cap) match checkout figures', () => {
  const db = loadDb();
  const order1002 = db.orders.find((o) => o.id === 1002);
  const calc1002 = invoice.computeInvoiceFigures(order1002);
  assert.equal(calc1002.discount, 102);
  assert.equal(calc1002.tax, 45.9);
  assert.equal(calc1002.total, 963.9);

  const order1004 = db.orders.find((o) => o.id === 1004);
  const calc1004 = invoice.computeInvoiceFigures(order1004);
  assert.equal(calc1004.discount, 150);
  assert.equal(calc1004.tax, 104.5);
  assert.equal(calc1004.total, 2194.5);
});

test('Ticket 1: Orders #1001 and #1007 use HSN slabs (5%/12%/18%) instead of flat 18%', () => {
  const db = loadDb();
  const order1001 = db.orders.find((o) => o.id === 1001);
  const calc1001 = invoice.computeInvoiceFigures(order1001);
  assert.equal(calc1001.rows[0].gstPercent, 18); // HSN 0902
  assert.equal(calc1001.rows[1].gstPercent, 5);  // HSN 0713
  assert.equal(calc1001.tax, 66.9);

  const order1007 = db.orders.find((o) => o.id === 1007);
  const calc1007 = invoice.computeInvoiceFigures(order1007);
  assert.equal(calc1007.rows[0].gstPercent, 12); // HSN 0405
  assert.equal(calc1007.rows[1].gstPercent, 5);  // HSN 1512
  assert.equal(calc1007.tax, 127);
});

test('Ticket 1: GST reconciliation reports zero mismatches across all 8 orders', () => {
  const db = loadDb();
  const recon = reports.getGstReconciliation(db);
  assert.equal(recon.totalChecked, 8);
  assert.equal(recon.mismatchCount, 0);
  assert.equal(recon.totalDelta, 0);
});

test('Ticket 1: rendered invoice HTML has no reconciliation warning banner for #1002', () => {
  const db = loadDb();
  const order1002 = db.orders.find((o) => o.id === 1002);
  const html = invoice.render(order1002);
  assert.ok(!html.includes('Accountant Reconciliation Notice'));
  assert.ok(html.includes('963.90'));
});

// --- Ticket 2: Order history & Khata (#3) ---

test('Ticket 2: dates.normalizeDateKey returns sortable YYYY-MM-DD key', () => {
  assert.equal(dates.normalizeDateKey('28/12/2021'), '2021-12-28');
  assert.equal(dates.normalizeDateKey('05/01/2022'), '2022-01-05');
  assert.equal(dates.normalizeDateKey('2022-01-31'), '2022-01-31');
});

test('Ticket 2: orders.list sorts newest first chronologically', () => {
  const db = loadDb();
  const list = orders.list(db);
  assert.deepEqual(
    list.map((o) => o.id),
    [1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001]
  );
});

test('Ticket 2: orders.list filters by YYYY-MM-DD date range accurately', () => {
  const db = loadDb();
  const jan = orders.list(db, { from: '2022-01-01', to: '2022-01-31' });
  assert.deepEqual(
    jan.map((o) => o.id),
    [1004, 1003, 1002]
  );
});

test('Ticket 2: ledger.recordSettlement adds numeric amount even when passed as string', () => {
  const db = loadDb();
  const res = ledger.recordSettlement(db, 1, '500', 'upi', 'Test settlement');
  assert.equal(res.ok, true);
  assert.equal(res.customer.totalSettled, 1700);
  assert.equal(res.customer.balance, 732.01);
  assert.equal(res.settlement.amount, 500);
});

// --- Ticket 3: Stock & cancellation (#2) ---

test('Ticket 3: inventory.check allows selling exact remaining sellable quantity', () => {
  const db = loadDb();
  // DRY-001 (id 6): stock 1, reserved 0 -> sellable 1
  assert.deepEqual(inventory.check(db.products, [{ id: 6, qty: 1 }]), { ok: true });
  // SPC-001 (id 11): stock 4, reserved 3 -> sellable 1
  assert.deepEqual(inventory.check(db.products, [{ id: 11, qty: 1 }]), { ok: true });
  // Requesting more than sellable still fails
  const over = inventory.check(db.products, [{ id: 6, qty: 2 }]);
  assert.equal(over.ok, false);
});

test('Ticket 3: cancelling Order #1007 restores physical stock for all items', () => {
  const db = loadDb();
  const gheeBefore = db.products.find((p) => p.id === 6).stock;
  const oilBefore = db.products.find((p) => p.id === 4).stock;
  const gheeReservedBefore = db.products.find((p) => p.id === 6).reserved;
  const oilReservedBefore = db.products.find((p) => p.id === 4).reserved;

  const res = orders.cancel(db, 1007, 'Customer cancelled');
  assert.equal(res.ok, true);
  assert.equal(res.order.status, 'cancelled');
  assert.equal(db.products.find((p) => p.id === 6).stock, gheeBefore + 2);
  assert.equal(db.products.find((p) => p.id === 4).stock, oilBefore + 2);
  assert.equal(db.products.find((p) => p.id === 6).reserved, gheeReservedBefore);
  assert.equal(db.products.find((p) => p.id === 4).reserved, oilReservedBefore);
});
