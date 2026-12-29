const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const rice = { name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: 0.05 };
const ghee = { name: 'Ghee', price: 400, qty: 1, hsn: '0405', gstRate: null };
const tea = { name: 'Tea', price: 140, qty: 2, hsn: '0902', gstRate: 18 };

function figures(items, coupon) {
  const billed = pricing.computeTotals(items, coupon);
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  return { billed, printed };
}

test('#1001 uses decimal GST and HSN slabs', () => {
  const { billed, printed } = figures([rice, ghee]);
  assert.equal(billed.total, 658);
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[5, 10], [12, 48]]);
  assert.equal(printed.tax, 58);
  assert.equal(printed.total, billed.total);
});

test('#1002 SAVE10 reduces taxable value before GST', () => {
  const { billed, printed } = figures([{ ...tea, qty: 5 }], 'SAVE10');
  assert.equal(billed.discount, 70);
  assert.equal(billed.tax, 113.4);
  assert.equal(printed.discount, billed.discount);
  assert.equal(printed.tax, billed.tax);
  assert.equal(printed.total, billed.total);
});

test('#1004 SAVE10 respects the cap on Rs 2240', () => {
  const { billed, printed } = figures([{ ...tea, qty: 16 }], 'SAVE10');
  assert.equal(billed.discount, 150);
  assert.equal(printed.subtotal, 2240);
  assert.equal(printed.discount, billed.discount);
  assert.equal(printed.tax, 376.2);
  assert.equal(printed.total, 2466.2);
});

test('#1008 18% items without a coupon match checkout', () => {
  const coffee = { name: 'Coffee', price: 120, qty: 1, hsn: '0901', gstRate: 18 };
  const { billed, printed } = figures([tea, coffee]);
  assert.equal(printed.discount, 0);
  assert.equal(printed.tax, 72);
  assert.equal(printed.total, 472);
  assert.equal(printed.total, billed.total);
  assert.deepEqual(printed.rows.map(row => row.lineTax), [50.4, 21.6]);
});

test('capped SAVE10 matches checkout for mixed HSN slabs and GST split', () => {
  const { billed, printed } = figures([
    { ...rice, qty: 16, gstRate: null },
    { ...ghee, price: 640 }
  ], 'SAVE10');
  const { rows, ...totals } = printed;
  const { lines, taxable, ...expected } = billed;
  assert.deepEqual(totals, expected);
  assert.deepEqual(rows.map(row => [row.hsn, row.gstPercent, row.line, row.lineTax]),
    lines.map(line => [line.hsn, line.gstPercent, line.gross, line.tax]));
});
