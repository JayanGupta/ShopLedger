const assert = require('node:assert/strict');
const test = require('node:test');
const db = require('../data/db.json');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

function getOrder(id) {
  const order = db.orders.find((entry) => entry.id === id);
  assert.ok(order, 'Expected bundled order #' + id);
  return order;
}

test('bundled invoices match the recorded order figures', () => {
  assert.equal(db.orders.length, 8);
  for (const order of db.orders) {
    const figures = invoice.computeInvoiceFigures(order);
    for (const field of ['subtotal', 'discount', 'tax', 'total']) {
      assert.equal(figures[field], order[field], 'Order #' + order.id + ' ' + field);
    }
  }
});

test('GST audit reports zero mismatches across the eight bundled orders', () => {
  const audit = reports.getGstReconciliation(db);
  assert.equal(audit.totalChecked, 8);
  assert.equal(audit.mismatchCount, 0);
  assert.equal(audit.totalDelta, 0);
});

test('order #1002 applies SAVE10 before calculating line GST', () => {
  const order = getOrder(1002);
  const figures = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures.rows.map((row) => row.gstPercent), [5, 5]);
  assert.deepEqual(figures.rows.map((row) => row.lineTax), [28.80, 17.10]);
  assert.equal(figures.discount, 102);
  assert.equal(figures.tax, 45.90);
  assert.equal(figures.total, 963.90);

  const html = invoice.render(order);
  assert.match(html, /₹963\.90/);
  assert.match(html, /₹45\.90/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});

test('order #1004 caps SAVE10 at ₹150', () => {
  const figures = invoice.computeInvoiceFigures(getOrder(1004));
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 104.50);
  assert.equal(figures.total, 2194.50);
});

test('orders without coupons still use each line’s HSN rate', () => {
  const order1001 = invoice.computeInvoiceFigures(getOrder(1001));
  const order1007 = invoice.computeInvoiceFigures(getOrder(1007));
  assert.deepEqual(order1001.rows.map((row) => row.gstPercent), [18, 5]);
  assert.deepEqual(order1007.rows.map((row) => row.gstPercent), [12, 5]);
  assert.equal(order1001.discount, 0);
  assert.equal(order1007.discount, 0);
});

test('printable invoice warns when the saved total differs', () => {
  const order = { ...getOrder(1002), total: 962.90 };
  const html = invoice.render(order);
  assert.match(html, /Accountant Reconciliation Notice/);
  assert.match(html, /by \+₹1\.00/);
});
