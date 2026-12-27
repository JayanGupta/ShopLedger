const test = require('node:test');
const assert = require('node:assert').strict;
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Stored checkout lines have HSN codes but no explicit gstRate override.
function item(name, hsn, price, qty) {
  return { name, hsn, price, qty };
}

function check(items, coupon, billed, printed, rows) {
  const checkout = pricing.computeTotals(items, coupon);
  const figures = invoice.computeInvoiceFigures({ items, coupon });
  const amounts = f => [f.subtotal, f.discount, f.tax, f.total];
  assert.deepEqual(amounts(checkout), billed);
  assert.deepEqual(amounts(figures), printed);
  assert.deepEqual(figures.rows.map(r => [r.gstPercent, r.lineTax]), rows);
}

test('#1001 uses 5% and 12% HSN slabs', () => {
  check([item('Rice', '1006', 90, 1), item('Ghee', '0405', 520, 1)], '',
    [610, 0, 66.9, 676.9], [610, 0, 66.9, 676.9], [[5, 4.5], [12, 62.4]]);
});

test('#1002 applies SAVE10 before GST', () => {
  check([item('Rice', '1006', 510, 2)], 'SAVE10',
    [1020, 102, 45.9, 963.9], [1020, 102, 45.9, 963.9], [[5, 45.9]]);
});

test('#1004 caps SAVE10 at 150', () => {
  check([item('Oil', '1508', 1120, 2)], 'SAVE10',
    [2240, 150, 104.5, 2194.5], [2240, 150, 104.5, 2194.5], [[5, 104.5]]);
});

test('#1008 matches checkout at 18% without a coupon', () => {
  check([item('Tea', '0902', 250, 2)], '',
    [500, 0, 90, 590], [500, 0, 90, 590], [[18, 90]]);
});

test('SAVE10 cap is allocated before mixed-slab GST', () => {
  const items = [item('Oil', '1508', 500, 2), item('Ghee', '0405', 1000, 1)];
  const coupon = 'SAVE10';
  const billed = pricing.computeTotals(items, coupon);
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], billed[key], key);
  }
  assert.deepEqual(printed.rows.map(r => [r.gstPercent, r.lineTax]),
    [[5, 46.25], [12, 111]]);
});
