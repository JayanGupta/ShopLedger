const { test } = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Leave gstRate unset so checkout resolves the HSN slab.
function item(name, hsn, price, qty) {
  return { name, hsn, price, qty };
}

const cases = [
  {
    id: 1001, coupon: '',
    items: [item('Rice', '1006', 100, 2), item('Butter', '0405', 260, 1)],
    expected: { subtotal: 460, discount: 0, tax: 41.2, cgst: 20.6, sgst: 20.6, total: 501.2 },
    rows: [[5, 10], [12, 31.2]]
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [item('Rice', '1006', 640, 1), item('Sunflower oil', '1512', 190, 2)],
    expected: { subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9 },
    rows: [[5, 28.8], [5, 17.1]]
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [item('Groundnut oil', '1508', 1120, 2)],
    expected: { subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5 },
    rows: [[5, 104.5]]
  },
  {
    id: 1008, coupon: '',
    items: [item('Tea', '0902', 140, 1), item('Syrup', '2106', 180, 2)],
    expected: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    rows: [[18, 25.2], [18, 64.8]]
  }
];

for (const { id, items, coupon, expected, rows } of cases) {
  test('CURRENT BEHAVIOUR: #' + id, () => {
    const checkout = pricing.computeTotals(items, coupon);
    const { rows: actualRows, ...figures } = invoice.computeInvoiceFigures({ id, items, coupon });
    assert.deepEqual(figures, expected);
    assert.deepEqual(actualRows.map(r => [r.gstPercent, r.lineTax]), rows);
    for (const key of Object.keys(expected)) assert.equal(figures[key], checkout[key], key);
  });
}

test('Capped SAVE10 across 5% and 12% slabs', () => {
  const items = [item('Rice', '1006', 500, 2), item('Butter', '0405', 250, 4)];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const result = invoice.computeInvoiceFigures({ items, coupon });

  // Each line gets half the capped discount, leaving 925 taxable per line.
  assert.deepEqual(result.rows.map(r => [r.gstPercent, r.lineTax]), [[5, 46.25], [12, 111]]);
  assert.equal(result.discount, 150);
  assert.equal(result.tax, 157.25);
  assert.equal(result.total, 2007.25);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(result[key], checkout[key], key);
  }
});
