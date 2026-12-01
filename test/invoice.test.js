const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

test('REGRESSION: #1001 invoice uses 5% and 12% HSN slabs', () => {
  const items = [
    { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 100, qty: 1, hsn: '0405' },
  ];
  const coupon = '';

  const checkout = pricing.computeTotals(items, coupon);
  const figures = invoice.computeInvoiceFigures({ id: 1001, items, coupon });

  assert.deepEqual(totals(checkout), {
    subtotal: 300, discount: 0, tax: 22, cgst: 11, sgst: 11, total: 322,
  });
  assert.deepEqual(totals(figures), {
    subtotal: 300, discount: 0, tax: 22, cgst: 11, sgst: 11, total: 322,
  });
  assert.deepEqual(checkout.lines.map(({ gstPercent, tax }) => [gstPercent, tax]), [
    [5, 10], [12, 12],
  ]);
  assert.deepEqual(figures.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [5, 10], [12, 12],
  ]);
});

test('REGRESSION: #1002 invoice applies SAVE10 before GST', () => {
  const items = [{ name: 'Ghee', price: 300, qty: 2, hsn: '0405', gstRate: 12 }];
  const coupon = 'SAVE10';

  const checkout = pricing.computeTotals(items, coupon);
  const figures = invoice.computeInvoiceFigures({ id: 1002, items, coupon });

  assert.deepEqual(totals(checkout), {
    subtotal: 600, discount: 60, tax: 64.8, cgst: 32.4, sgst: 32.4, total: 604.8,
  });
  assert.deepEqual(totals(figures), {
    subtotal: 600, discount: 60, tax: 64.8, cgst: 32.4, sgst: 32.4, total: 604.8,
  });
  assert.deepEqual(figures.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [12, 64.8],
  ]);
});

test('REGRESSION: #1004 invoice applies the ₹150 SAVE10 cap at ₹2,240', () => {
  const items = [{ name: 'Tea', price: 280, qty: 8, hsn: '0902', gstRate: 18 }];
  const coupon = 'SAVE10';

  const checkout = pricing.computeTotals(items, coupon);
  const figures = invoice.computeInvoiceFigures({ id: 1004, items, coupon });

  assert.deepEqual(totals(checkout), {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2,
  });
  assert.deepEqual(totals(figures), {
    subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2,
  });
  assert.deepEqual(figures.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [18, 376.2],
  ]);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout at 18% without a coupon', () => {
  const items = [
    { name: 'Tea', price: 100, qty: 2, hsn: '0902' },
    { name: 'Coffee', price: 50, qty: 1, hsn: '0901', gstRate: 18 },
  ];
  const coupon = '';

  const checkout = pricing.computeTotals(items, coupon);
  const figures = invoice.computeInvoiceFigures({ id: 1008, items, coupon });

  const expected = {
    subtotal: 250, discount: 0, tax: 45, cgst: 22.5, sgst: 22.5, total: 295,
  };
  assert.deepEqual(totals(checkout), expected);
  assert.deepEqual(totals(figures), expected);
  assert.deepEqual(figures.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [18, 36], [18, 9],
  ]);
});

test('invoice matches checkout with mixed HSN slabs and a capped coupon', () => {
  const items = [
    { name: 'Rice', price: 560, qty: 2, hsn: '1006' },
    { name: 'Ghee', price: 1120, qty: 1, hsn: '0405' },
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const figures = invoice.computeInvoiceFigures({ items, coupon });

  assert.deepEqual(totals(checkout), {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65,
  });
  assert.deepEqual(totals(figures), totals(checkout));
  assert.deepEqual(figures.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]), [
    [5, 52.25], [12, 125.4],
  ]);

  const reprint = invoice.computeInvoiceFigures({
    ...totals(checkout),
    items,
    coupon: 'RETIRED_COUPON',
  });
  assert.deepEqual(totals(reprint), totals(checkout));
  assert.deepEqual(reprint.rows, figures.rows);
});
