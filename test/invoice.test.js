const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');

function line(name, hsn, price, qty) {
  return { name, hsn, price, qty };
}

function totals(figures) {
  return [figures.subtotal, figures.discount, figures.tax, figures.total];
}

function discountedOrder() {
  return {
    id: 1002,
    coupon: 'SAVE10',
    total: 963.90,
    items: [line('Rice', '1006', 640, 1), line('Oil', '1512', 190, 2)]
  };
}

test('invoice charges GST after the proportional SAVE10 discount for the #1002 cart', () => {
  const figures = invoice.computeInvoiceFigures(discountedOrder());

  assert.deepEqual(totals(figures), [1020, 102, 45.90, 963.90]);
  assert.deepEqual(figures.rows.map((row) => [row.gstPercent, row.line, row.lineTax]), [
    [5, 640, 28.80],
    [5, 380, 17.10]
  ]);
});

test('invoice observes the ₹150 SAVE10 cap for the #1004 cart', () => {
  const figures = invoice.computeInvoiceFigures({
    coupon: ' save10 ',
    items: [line('Oil', '1508', 1120, 2)]
  });

  assert.deepEqual(totals(figures), [2240, 150, 104.50, 2194.50]);
});

test('invoice uses each HSN GST rate for the #1001 and #1007 carts without coupons', () => {
  const mixedTea = invoice.computeInvoiceFigures({
    items: [line('Tea', '0902', 140, 2), line('Lentils', '0713', 165, 2)]
  });
  const mixedGhee = invoice.computeInvoiceFigures({
    items: [line('Ghee', '0405', 450, 2), line('Oil', '1512', 190, 2)]
  });

  assert.deepEqual(totals(mixedTea), [610, 0, 66.90, 676.90]);
  assert.deepEqual(mixedTea.rows.map((row) => row.gstPercent), [18, 5]);
  assert.deepEqual(totals(mixedGhee), [1280, 0, 127, 1407]);
  assert.deepEqual(mixedGhee.rows.map((row) => row.gstPercent), [12, 5]);
});

test('invoice preserves the already matching #1008 cart', () => {
  const figures = invoice.computeInvoiceFigures({
    items: [line('Tea', '0902', 140, 1), line('Concentrate', '2106', 180, 2)]
  });

  assert.deepEqual(totals(figures), [500, 0, 90, 590]);
});

test('invoice applies an eligible flat discount before tax and ignores ineligible coupons', () => {
  const items = [line('Rice', '1006', 400, 1)];

  assert.deepEqual(totals(invoice.computeInvoiceFigures({ items, coupon: 'FLAT50' })), [400, 50, 17.50, 367.50]);
  assert.deepEqual(totals(invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' })), [400, 0, 20, 420]);
  assert.deepEqual(totals(invoice.computeInvoiceFigures({ items, coupon: 'DIWALI20' })), [400, 0, 20, 420]);
});

test('invoice uses checkout line rounding and splits an odd GST cent between CGST and SGST', () => {
  const order = {
    id: 1010,
    total: 10.64,
    items: [line('Rice sample', '1006', '10.03', '1'), line('Oil sample', '1512', 0.10, 1)]
  };
  const figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual(totals(figures), [10.13, 0, 0.51, 10.64]);
  assert.deepEqual(figures.rows.map((row) => row.lineTax), [0.50, 0.01]);
  assert.deepEqual([figures.cgst, figures.sgst], [0.26, 0.25]);
  assert.match(invoice.render(order), /₹10\.03/);
});

test('rendered invoice shows the line and payable totals and still warns about a ledger discrepancy', () => {
  const order = discountedOrder();
  const html = invoice.render(order);

  assert.match(html, /GST Amt/);
  assert.match(html, /<td class="r">₹28\.80<\/td>/);
  assert.match(html, /<td class="r"><strong>₹640\.00<\/strong><\/td>/);
  assert.match(html, /Total GST\)<\/td><td class="r">₹45\.90<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹963\.90<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);

  const mismatched = invoice.render({ ...order, total: 964.90 });
  assert.match(mismatched, /Accountant Reconciliation Notice/);
  assert.match(mismatched, /ledger recorded total \(₹964\.90\) by -₹1\.00/i);
});
