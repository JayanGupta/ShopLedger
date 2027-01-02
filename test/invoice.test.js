const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved lines normally have an HSN and no explicit GST override.
function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

function check(items, coupon, billed, printed, rows) {
  const checkout = pricing.computeTotals(items, coupon);
  const result = invoice.computeInvoiceFigures({ items, coupon });
  assert.equal(checkout.total, billed);
  assert.deepEqual([result.subtotal, result.discount, result.tax, result.total], printed);
  assert.deepEqual(result.rows.map(row => [row.gstPercent, row.lineTax]), rows);
}

test('#1001 uses 5% and 12% HSN slabs', () => {
  check([item('Dal', 165, 2, '0713'), item('Butter', 260, 1, '0405')],
    '', 637.7, [590, 0, 47.7, 637.7], [[5, 16.5], [12, 31.2]]);
});

test('#1002 applies SAVE10 before GST', () => {
  check([item('Rice', 640, 1, '1006'), item('Oil', 190, 2, '1512')],
    'SAVE10', 963.9, [1020, 102, 45.9, 963.9], [[5, 28.8], [5, 17.1]]);
});

test('#1004 caps SAVE10 at ₹150', () => {
  check([item('Groundnut oil', 1120, 2, '1508')],
    'SAVE10', 2194.5, [2240, 150, 104.5, 2194.5], [[5, 104.5]]);
});

test('#1008 keeps 18% lines without a coupon', () => {
  check([item('Tea', 140, 1, '0902'), item('Syrup', 180, 2, '2106')],
    '', 590, [500, 0, 90, 590], [[18, 25.2], [18, 64.8]]);
});

test('Mixed slabs match checkout after capped SAVE10', () => {
  const items = [item('Rice', 640, 2, '1006'), item('Butter', 260, 2, '0405')];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const result = invoice.computeInvoiceFigures({ items, coupon });
  assert.equal(result.discount, 150);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(result[key], checkout[key], key);
  }
  assert.deepEqual(result.rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax]));
});
