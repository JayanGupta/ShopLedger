const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Checkout persists HSN, but normally omits the optional gstRate override.
function item(hsn, price, qty, gstRate) {
  return { name: hsn, hsn, price, qty, gstRate };
}

function check(order, billed, printed, rows) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const result = invoice.computeInvoiceFigures(order);
  const amounts = x => [x.subtotal, x.discount, x.tax, x.total];
  assert.deepEqual(amounts(checkout), billed);
  assert.deepEqual(amounts(result), printed);
  assert.deepEqual(result.rows.map(r => [r.gstPercent, r.lineTax]), rows);
}

test('#1001 HSN slabs of 5% and 12%', () => {
  check({ items: [item('1006', 90, 1), item('0405', 260, 2)], coupon: '' },
    [610, 0, 66.9, 676.9], [610, 0, 66.9, 676.9], [[5, 4.5], [12, 62.4]]);
});

test('#1002 SAVE10 before GST', () => {
  check({ items: [item('1006', 640, 1), item('1512', 190, 2)], coupon: 'SAVE10' },
    [1020, 102, 45.9, 963.9], [1020, 102, 45.9, 963.9], [[5, 28.8], [5, 17.1]]);
});

test('#1004 SAVE10 capped at 150', () => {
  check({ items: [item('1006', 560, 4)], coupon: 'SAVE10' },
    [2240, 150, 104.5, 2194.5], [2240, 150, 104.5, 2194.5], [[5, 104.5]]);
});

test('#1008 all 18% without coupon', () => {
  check({ items: [item('0902', 100, 2), item('0901', 150, 1, 18)], coupon: '' },
    [350, 0, 63, 413], [350, 0, 63, 413], [[18, 36], [18, 27]]);
});

test('mixed GST and capped SAVE10 match checkout line by line', () => {
  const order = {
    items: [item('1006', 640, 2), item('0405', 480, 2)],
    coupon: 'SAVE10'
  };
  const expected = pricing.computeTotals(order.items, order.coupon);
  const actual = invoice.computeInvoiceFigures(order);
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(actual[key], expected[key], key);
  }
  assert.deepEqual(actual.rows.map(r => [r.gstPercent, r.line, r.lineTax]),
    expected.lines.map(r => [r.gstPercent, r.gross, r.tax]));
  const html = invoice.render({ ...order, id: 1, total: expected.total });
  assert.ok(html.includes('₹' + expected.total.toFixed(2)));
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
