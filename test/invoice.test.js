const test = require('node:test');
const assert = require('node:assert/strict');
const seed = require('../data/db.json');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');

test('all eight invoices reconcile with recorded checkout figures', () => {
  const audit = reports.getGstReconciliation(seed);
  assert.equal(audit.totalChecked, 8);
  assert.equal(audit.mismatchCount, 0);
  for (const order of seed.orders) {
    if (order.status === 'cancelled') continue;
    const calc = invoice.computeInvoiceFigures(order);
    assert.equal(calc.discount, order.discount);
    assert.equal(calc.total, order.total);
    assert.equal(calc.tax, order.tax);
    assert.equal(Number(calc.rows.reduce((sum, r) => sum + r.lineTax, 0).toFixed(2)), order.tax);
    assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
  }
});
