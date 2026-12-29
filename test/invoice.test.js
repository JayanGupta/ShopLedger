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

test('CURRENT BEHAVIOUR: #1001 misreads decimal GST and ignores HSN', () => {
  const { billed, printed } = figures([rice, ghee]);
  assert.equal(billed.total, 658);
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]), [[0, 0.1], [18, 72]]);
  assert.equal(printed.tax, 72.1);
  assert.equal(printed.total, 672.1);
});

test('CURRENT BEHAVIOUR: #1002 SAVE10 discounts tax but leaves GST unchanged', () => {
  const { billed, printed } = figures([{ ...tea, qty: 5 }], 'SAVE10');
  assert.equal(billed.discount, 70);
  assert.equal(billed.tax, 113.4);
  assert.equal(printed.discount, 82.6);
  assert.equal(printed.tax, 126);
  assert.equal(printed.total, billed.total);
});

test('CURRENT BEHAVIOUR: #1004 SAVE10 exceeds the cap on Rs 2240', () => {
  const { billed, printed } = figures([{ ...tea, qty: 16 }], 'SAVE10');
  assert.equal(billed.discount, 150);
  assert.equal(printed.subtotal, 2240);
  assert.equal(printed.discount, 264.32);
  assert.equal(printed.tax, 403.2);
  assert.equal(printed.total, 2378.88);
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
