const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Synthetic orders. An absent rate leaves the slab to the HSN lookup.
const rice = { name: 'Rice', price: 320, qty: 2, hsn: '1006', gstRate: undefined };
const ghee = { name: 'Ghee', price: 400, qty: 1, hsn: '0405', gstRate: undefined };
const tea = { name: 'Tea', price: 200, qty: 2, hsn: '0902', gstRate: 18 };
const coffee = { name: 'Coffee', price: 100, qty: 1, hsn: '0901', gstRate: undefined };

function check(order, billed, printed, slabs) {
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const figures = invoice.computeInvoiceFigures(order);
  const amounts = x => [x.subtotal, x.discount, x.tax, x.cgst, x.sgst, x.total];
  assert.deepEqual(amounts(checkout), billed);
  assert.deepEqual(amounts(figures), printed);
  assert.deepEqual(figures.rows.map(r => [r.gstPercent, r.lineTax]), slabs);
}

test('#1001 prints 5% and 12% HSN slabs', () => {
  check({ items: [rice, ghee], coupon: '' },
    [1040, 0, 80, 40, 40, 1120],
    [1040, 0, 80, 40, 40, 1120], [[5, 32], [12, 48]]);
});

test('#1002 applies SAVE10 before GST', () => {
  check({ items: [rice], coupon: 'SAVE10' },
    [640, 64, 28.8, 14.4, 14.4, 604.8],
    [640, 64, 28.8, 14.4, 14.4, 604.8], [[5, 28.8]]);
});

test('#1004 caps SAVE10 at 150 before GST', () => {
  check({ items: [rice, { ...ghee, qty: 4 }], coupon: 'SAVE10' },
    [2240, 150, 209, 104.5, 104.5, 2299],
    [2240, 150, 209, 104.5, 104.5, 2299], [[5, 29.86], [12, 179.14]]);
});

test('#1008 matches checkout at 18% without a coupon', () => {
  check({ items: [tea, coffee], coupon: '' },
    [500, 0, 90, 45, 45, 590],
    [500, 0, 90, 45, 45, 590], [[18, 72], [18, 18]]);
});

test('Mixed SAVE10 preserves checkout line GST and odd-paisa split', () => {
  const items = [rice, { ...ghee, price: 401 }];
  const billed = pricing.computeTotals(items, 'SAVE10');
  const printed = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], billed[key], key);
  }
  assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]),
    billed.lines.map(line => [line.gstPercent, line.tax]));
});
