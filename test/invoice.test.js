const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const mixedItems = [
  { name: 'Rice', price: 200, qty: 2, hsn: '1006' },
  { name: 'Ghee', price: 200, qty: 1, hsn: '0405' }
];
const bulkItems = [{ name: 'Tea', price: 280, qty: 8, hsn: '0902' }];
const standardItems = [{ name: 'Coffee', price: 125, qty: 2, hsn: '0901', gstRate: 18 }];

function figures({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function invoiceLines({ rows }) {
  return rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]);
}

test('#1001 uses the 5% and 12% HSN slabs', () => {
  const items = mixedItems;
  const coupon = '';
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const checkout = pricing.computeTotals(items, coupon);

  assert.deepEqual(figures(printed), { subtotal: 600, discount: 0, tax: 44, cgst: 22, sgst: 22, total: 644 });
  assert.deepEqual(invoiceLines(printed), [[5,20],[12,24]]);
  assert.deepEqual(figures(checkout), { subtotal: 600, discount: 0, tax: 44, cgst: 22, sgst: 22, total: 644 });
});

test('#1002 applies SAVE10 before line GST', () => {
  const items = mixedItems;
  const coupon = 'SAVE10';
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const checkout = pricing.computeTotals(items, coupon);

  assert.deepEqual(figures(printed), { subtotal: 600, discount: 60, tax: 39.6, cgst: 19.8, sgst: 19.8, total: 579.6 });
  assert.deepEqual(invoiceLines(printed), [[5,18],[12,21.6]]);
  assert.deepEqual(figures(checkout), { subtotal: 600, discount: 60, tax: 39.6, cgst: 19.8, sgst: 19.8, total: 579.6 });
});

test('#1004 caps SAVE10 at ₹150 before GST', () => {
  const items = bulkItems;
  const coupon = 'SAVE10';
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const checkout = pricing.computeTotals(items, coupon);

  assert.deepEqual(figures(printed), { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2 });
  assert.deepEqual(invoiceLines(printed), [[18,376.2]]);
  assert.deepEqual(figures(checkout), { subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2 });
});

test('CURRENT BEHAVIOUR: #1008 matches checkout at 18% without a coupon', () => {
  const items = standardItems;
  const coupon = '';
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  const checkout = pricing.computeTotals(items, coupon);

  assert.deepEqual(figures(printed), { subtotal: 250, discount: 0, tax: 45, cgst: 22.5, sgst: 22.5, total: 295 });
  assert.deepEqual(invoiceLines(printed), [[18,45]]);
  assert.deepEqual(figures(checkout), { subtotal: 250, discount: 0, tax: 45, cgst: 22.5, sgst: 22.5, total: 295 });
});

test('invoice matches checkout totals and each discounted HSN line for a capped coupon', () => {
  const items = [
    { name: 'Rice', price: 400, qty: 3, hsn: '1006' },
    { name: 'Ghee', price: 520, qty: 2, hsn: '0405' }
  ];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const order = { id: 1, items, coupon, ...figures(checkout) };
  const printed = invoice.computeInvoiceFigures(order);

  assert.equal(checkout.discount, 150);
  assert.deepEqual(figures(printed), figures(checkout));
  assert.deepEqual(invoiceLines(printed), checkout.lines.map(line => [line.gstPercent, line.tax]));
  const html = invoice.render(order);
  assert.match(html, /<td class="r">5%<\/td>/);
  assert.match(html, /<td class="r">12%<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2262\.42<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});