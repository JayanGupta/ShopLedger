const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved lines normally omit gstRate. Leave it undefined to exercise HSN lookup.
function item(hsn, price, qty, gstRate) {
  return { hsn, price, qty, gstRate, name: 'Item ' + hsn, sku: 'SKU-' + hsn };
}

function figures(items, coupon = '') {
  return {
    printed: invoice.computeInvoiceFigures({ items, coupon }),
    billed: pricing.computeTotals(items, coupon)
  };
}

function checkInvoice(printed, subtotal, discount, tax, total, lines) {
  assert.deepEqual(
    [printed.subtotal, printed.discount, printed.tax, printed.total],
    [subtotal, discount, tax, total]
  );
  assert.deepEqual(printed.rows.map(r => [r.gstPercent, r.lineTax]), lines);
}

test('#1001 prints 5% and 12% HSN slabs', () => {
  const { printed, billed } = figures([item('1006', 100, 2), item('0405', 300, 1)]);
  assert.equal(billed.total, 546);
  checkInvoice(printed, 500, 0, 46, 546, [[5, 10], [12, 36]]);
});

test('#1002 applies SAVE10 before GST', () => {
  const { printed, billed } = figures([item('1006', 640, 1), item('1512', 190, 2)], 'SAVE10');
  assert.equal(billed.total, 963.90);
  checkInvoice(printed, 1020, 102, 45.90, 963.90, [[5, 28.80], [5, 17.10]]);
});

test('#1004 caps SAVE10 at ₹150', () => {
  const { printed, billed } = figures([item('0902', 560, 2), item('0901', 1120, 1)], 'SAVE10');
  assert.equal(billed.discount, 150);
  checkInvoice(printed, 2240, 150, 376.20, 2466.20, [[18, 188.10], [18, 188.10]]);
});

test('Mixed slabs match checkout after a capped pre-tax discount', () => {
  const { printed, billed } = figures([item('1006', 1120, 1), item('0405', 560, 2)], 'SAVE10');
  checkInvoice(printed, 2240, 150, 177.65, 2267.65, [[5, 52.25], [12, 125.40]]);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], billed[key], key);
  }
  assert.deepEqual(printed.rows.map(r => r.line), billed.lines.map(l => l.gross));
});

test('#1008 matches checkout at 18% without a coupon', () => {
  const { printed, billed } = figures([item('0902', 140, 2), item('0901', 120, 1, 18)]);
  assert.equal(billed.total, 472);
  checkInvoice(printed, 400, 0, 72, 472, [[18, 50.40], [18, 21.60]]);
});
