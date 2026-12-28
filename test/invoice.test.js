const test = require('node:test');
const assert = require('node:assert').strict;
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const rice = { name: 'Rice', price: 100, qty: 2, hsn: '1006', gstRate: 5 };
const ghee = { name: 'Ghee', price: 400, qty: 1, hsn: '0405', gstRate: 12 };
const tea = { name: 'Tea', price: 150, qty: 2, hsn: '0902', gstRate: 18 };

function check(order, expected, lineTaxes, billed) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const { rows, ...figures } = invoice.computeInvoiceFigures(order);
  assert.equal(checkout.total, billed);
  assert.deepEqual(figures, expected);
  assert.deepEqual(rows.map(r => r.gstPercent), checkout.lines.map(l => l.gstPercent));
  assert.deepEqual(rows.map(r => r.lineTax), lineTaxes);
}

test('#1001 mixed GST without coupon', () => {
  check({ items: [rice, ghee], coupon: null },
    { subtotal: 600, discount: 0, tax: 58, cgst: 29, sgst: 29, total: 658 },
    [10, 48], 658);
});

test('#1002 SAVE10 before GST', () => {
  check({ items: [rice, ghee], coupon: 'SAVE10' },
    { subtotal: 600, discount: 60, tax: 52.2, cgst: 26.1, sgst: 26.1, total: 592.2 },
    [9, 43.2], 592.2);
});

test('#1004 SAVE10 capped at ₹150', () => {
  check({ items: [{ ...ghee, price: 560, qty: 4 }], coupon: 'SAVE10' },
    { subtotal: 2240, discount: 150, tax: 250.8, cgst: 125.4, sgst: 125.4, total: 2340.8 },
    [250.8], 2340.8);
});

test('#1008 all 18% without coupon', () => {
  check({ items: [tea, { name: 'Coffee', price: 200, qty: 1, hsn: '0901', gstRate: 18 }], coupon: null },
    { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    [54, 36], 590);
});

test('HSN slabs apply after capped SAVE10', () => {
  const order = {
    items: [
      { name: 'Rice', price: 560, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' }
    ],
    coupon: 'SAVE10'
  };
  const { lines, taxable, ...checkout } = pricing.computeTotals(order.items, order.coupon);
  const { rows, ...figures } = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures, checkout);
  assert.deepEqual(rows.map(r => [r.gstPercent, r.lineTax]), [[5, 52.25], [12, 125.4]]);
});
