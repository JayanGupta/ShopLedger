const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');

test('an undiscounted 18% invoice retains its figures', () => {
  const result = invoice.computeInvoiceFigures({
    items: [{name: 'Tea', price: 100, qty: 2, hsn: '0902'}]
  });
  assert.equal(result.subtotal, 200);
  assert.equal(result.discount, 0);
  assert.equal(result.tax, 36);
  assert.equal(result.total, 236);
  assert.equal(result.rows[0].lineTax, 36);
});

test('rendering preserves the input and warns about a different ledger total', () => {
  const order = {
    id: 42, customer: '<Customer>', total: 230,
    items: [{name: '<Tea>', price: 100, qty: 2, hsn: '0902'}]
  };
  const before = structuredClone(order);
  const html = invoice.render(order);
  assert.match(html, /Accountant Reconciliation Notice/);
  assert.match(html, /&lt;Tea&gt;/);
  assert.deepEqual(order, before);
});
