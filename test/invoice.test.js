const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');

test('prints per-item GST after allocating the capped SAVE10 discount', () => {
  const order = {
    id: 1,
    items: [
      { name: 'Oil', hsn: '1508', qty: 2, price: 1120 },
      { name: 'Tea', hsn: '0902', qty: 2, price: 140 }
    ],
    coupon: 'SAVE10',
    total: 2522.73
  };

  const { rows, ...totals } = invoice.computeInvoiceFigures(order);
  assert.deepEqual(totals, {
    subtotal: 2520, discount: 150, tax: 152.73,
    cgst: 76.37, sgst: 76.36, total: 2522.73
  });
  assert.deepEqual(rows.map(row => [row.gstPercent, row.lineTax]), [
    [5, 105.33],
    [18, 47.40]
  ]);

  const html = invoice.render(order);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2522\.73<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
