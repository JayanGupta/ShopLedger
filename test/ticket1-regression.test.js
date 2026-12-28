const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const order = require('./fixtures/orders.json').find(order => order.id === 1002);

test('discounted 5% items match the recorded invoice figures', () => {
  const figures = invoice.computeInvoiceFigures(order);
  assert.equal(figures.subtotal, 1020);
  assert.equal(figures.discount, 102);
  assert.equal(figures.tax, 45.90);
  assert.equal(figures.total, 963.90);
  assert.deepEqual(figures.rows.map(row => row.gstPercent), [5, 5]);
  assert.deepEqual(figures.rows.map(row => row.lineTax), [28.80, 17.10]);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
});
