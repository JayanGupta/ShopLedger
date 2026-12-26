const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

// Each line records HSN, unit price, quantity, GST percentage and expected tax.
function order(id, coupon, discount, tax, total, lines) {
  const items = lines.map(([hsn, price, qty]) => ({ hsn, price, qty }));
  return { id, coupon, discount, tax, total, items,
    subtotal: items.reduce((sum, item) => sum + item.price * item.qty, 0),
    expectedRows: lines.map(line => line.slice(3)) };
}

const orders = [
  order(1001, '', 0, 66.9, 676.9, [['0902', 140, 2, 18, 50.4], ['0713', 165, 2, 5, 16.5]]),
  order(1002, 'SAVE10', 102, 45.9, 963.9, [['1006', 640, 1, 5, 28.8], ['1512', 190, 2, 5, 17.1]]),
  order(1003, 'FLAT50', 50, 49.35, 399.35, [['0405', 260, 1, 12, 27.3], ['0902', 140, 1, 18, 22.05]]),
  order(1004, 'SAVE10', 150, 104.5, 2194.5, [['1508', 1120, 2, 5, 104.5]]),
  order(1005, 'FLAT50', 50, 91.96, 1041.96, [['1006', 640, 1, 5, 30.4], ['2106', 180, 2, 18, 61.56]]),
  order(1006, 'WELCOME', 60.5, 155.61, 1305.11, [['0405', 450, 2, 12, 102.6], ['0901', 310, 1, 18, 53.01]]),
  order(1007, '', 0, 127, 1407, [['0405', 450, 2, 12, 108], ['1512', 190, 2, 5, 19]]),
  order(1008, '', 0, 90, 590, [['0902', 140, 1, 18, 25.2], ['2106', 180, 2, 18, 64.8]])
];

for (const saved of orders) {
  test('invoice matches checkout for order ' + saved.id, () => {
    const figures = invoice.computeInvoiceFigures(saved);
    const checkout = pricing.computeTotals(saved.items, saved.coupon);
    for (const field of ['subtotal', 'discount', 'tax', 'total', 'cgst', 'sgst']) {
      assert.equal(figures[field], checkout[field], field);
    }
    for (const key of ['subtotal', 'discount', 'tax', 'total']) {
      assert.equal(figures[key], saved[key], key);
    }
    assert.deepEqual(figures.rows.map(row => [row.gstPercent, row.lineTax]), saved.expectedRows);
    assert.equal(Math.round((figures.cgst + figures.sgst) * 100), Math.round(saved.tax * 100));
    assert.doesNotMatch(invoice.render(saved), /Accountant Reconciliation Notice/);
  });
}

test('GST audit reconciles all eight orders and still detects a changed ledger total', () => {
  const audit = reports.getGstReconciliation({ orders });
  assert.equal(audit.totalChecked, 8);
  assert.equal(audit.mismatchCount, 0);
  assert.equal(audit.totalDelta, 0);
  const changed = { ...orders[0], total: orders[0].total + 1 };
  assert.equal(reports.getGstReconciliation({ orders: [changed] }).mismatchCount, 1);
  assert.match(invoice.render(changed), /Accountant Reconciliation Notice/);
});

for (const [coupon, price, discount] of [
  ['DIWALI20', 1500, 0],
  ['SAVE10', 499, 0],
  ['SAVE10', 500, 50]
]) {
  test(coupon + ' on ₹' + price + ' respects coupon eligibility', () => {
    const items = [{ price, qty: 1, hsn: '1006' }];
    const figures = invoice.computeInvoiceFigures({ items, coupon });
    assert.equal(figures.discount, discount);
    assert.equal(figures.tax, pricing.computeTotals(items, coupon).tax);
  });
}

test('unknown HSN uses the default rate and explicit GST overrides the slab', () => {
  const items = [
    { price: 100, qty: 1, hsn: '9999' },
    { price: 100, qty: 1, hsn: '1006', gstRate: 0.12 },
    { price: 100, qty: 1, hsn: '1006', gstRate: 0 }
  ];
  const figures = invoice.computeInvoiceFigures({ items });
  assert.deepEqual(figures.rows.map(row => row.gstPercent), [18, 12, 0]);
  assert.equal(figures.tax, 30);
});
