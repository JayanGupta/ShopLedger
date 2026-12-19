const test = require('node:test');
const assert = require('node:assert').strict;
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');
const reports = require('../lib/reports');

function item(hsn, price, qty = 1) {
  return { id: Number(hsn), sku: 'SKU-' + hsn, name: 'Item', hsn, price, qty };
}

const rice = [item('1006', 640), item('1512', 190, 2)];

test('prints the saved product metadata and gross line value', () => {
  const row = invoice.computeInvoiceFigures({ items: rice }).rows[1];
  assert.deepEqual([row.sku, row.hsn, row.qty, row.price, row.line],
    ['SKU-1512', '1512', 2, 190, 380]);
});

test('flags a genuine saved total discrepancy', () => {
  const order = { id: 1, items: [item('0902', 100)], total: 117, tax: 18 };
  assert.match(invoice.render(order), /Accountant Reconciliation Notice/);
  assert.equal(reports.getGstReconciliation({ orders: [order] }).mismatchCount, 1);
});

test('SAVE10 uses the subtotal and taxes the discounted lines', () => {
  const order = { id: 2, items: rice, coupon: 'SAVE10', subtotal: 1020,
    discount: 102, tax: 45.9, total: 963.9 };
  const f = invoice.computeInvoiceFigures(order);
  assert.deepEqual([f.discount, f.tax, f.total], [102, 45.9, 963.9]);
  assert.match(invoice.render(order), /₹963\.90/);
  assert.doesNotMatch(invoice.render(order), /Accountant Reconciliation Notice/);
  assert.equal(reports.getGstReconciliation({ orders: [order] }).mismatchCount, 0);
});

test('mixed slabs use 5, 12 and 18 percent with an 18 percent fallback', () => {
  const f = invoice.computeInvoiceFigures({
    items: ['1006', '0405', '0902', 'unknown'].map(h => item(h, 100))
  });
  assert.deepEqual(f.rows.map(r => r.gstPercent), [5, 12, 18, 18]);
  assert.equal(f.total, 453);
});

test('SAVE10 caps the discount at 150', () => {
  const f = invoice.computeInvoiceFigures({ items: [item('1006', 2000)], coupon: 'SAVE10' });
  assert.deepEqual([f.discount, f.tax, f.total], [150, 92.5, 1942.5]);
});

for (const coupon of ['FLAT50', 'WELCOME', 'DIWALI20', 'WHOLESALE15']) {
  test(coupon + ' matches checkout including line rounding and GST split', () => {
    const items = [item('1006', 123.45), item('0405', 123.56), item('0902', 123.67)];
    const expected = pricing.computeTotals(items, coupon);
    const f = invoice.computeInvoiceFigures({ items, coupon });
    for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
      assert.equal(f[key], expected[key], key);
    }
    assert.deepEqual(f.rows.map(r => r.lineTax), expected.lines.map(l => l.tax));
  });
}
