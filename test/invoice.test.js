const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Stored checkout items normally have HSN but no explicit rate.
function item(name, hsn, price, qty, gstRate) {
  return { name, hsn, price, qty, gstRate };
}

const cases = [
  {
    id: 1001, coupon: '',
    items: [item('Rice', '1006', 600, 1), item('Ghee', '0405', 200, 2)],
    billed: [1000, 0, 78, 39, 39, 1078],
    printed: [1000, 0, 78, 39, 39, 1078],
    rows: [[5, 30], [12, 48]]
  },
  {
    id: 1002, coupon: 'SAVE10',
    items: [item('Rice', '1006', 600, 1), item('Tea', '0902', 400, 1)],
    billed: [1000, 100, 91.8, 45.9, 45.9, 991.8],
    printed: [1000, 100, 91.8, 45.9, 45.9, 991.8],
    rows: [[5, 27], [18, 64.8]]
  },
  {
    id: 1004, coupon: 'SAVE10',
    items: [item('Groundnut oil', '1508', 1120, 2)],
    billed: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    printed: [2240, 150, 104.5, 52.25, 52.25, 2194.5],
    rows: [[5, 104.5]]
  },
  {
    id: 1008, coupon: '',
    items: [item('Tea', '0902', 300, 2), item('Coffee', '0901', 400, 1)],
    billed: [1000, 0, 180, 90, 90, 1180],
    printed: [1000, 0, 180, 90, 90, 1180],
    rows: [[18, 108], [18, 72]]
  }
];

function figures(result) {
  return [result.subtotal, result.discount, result.tax, result.cgst, result.sgst, result.total];
}

for (const order of cases) {
  test('CURRENT BEHAVIOUR: #' + order.id, () => {
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const print = invoice.computeInvoiceFigures(order);
    assert.deepEqual(figures(checkout), order.billed);
    assert.deepEqual(figures(print), order.printed);
    assert.deepEqual(print.rows.map(row => [row.gstPercent, row.lineTax]), order.rows);
  });
}

test('Invoice matches checkout for mixed HSN slabs and capped SAVE10', () => {
  const order = {
    items: [item('Oil', '1508', 1120, 1), item('Ghee', '0405', 560, 2)],
    coupon: 'SAVE10'
  };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const print = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(checkout), [2240, 150, 177.65, 88.83, 88.82, 2267.65]);
  assert.deepEqual(figures(print), figures(checkout));
  assert.deepEqual(print.rows.map(row => [row.gstPercent, row.lineTax]),
    checkout.lines.map(line => [line.gstPercent, line.tax]));
});
