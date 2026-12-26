const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function rice(price, qty) {
  return { name: 'Rice', sku: 'RICE', price, qty, hsn: '1006' };
}

function ghee(price, qty) {
  return { name: 'Ghee', sku: 'GHEE', price, qty, hsn: '0405' };
}

function summary({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function invoiceLines(figures) {
  return figures.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]);
}

function checkoutLines(totals) {
  return totals.lines.map(({ gstPercent, tax }) => [gstPercent, tax]);
}

test('CURRENT BEHAVIOUR: #1001 invoice matches the 5% and 12% checkout slabs', () => {
  const order = { id: 1001, items: [rice(50, 2), ghee(200, 1)], coupon: '' };
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(summary(checkout), {
    subtotal: 300, discount: 0, tax: 29, cgst: 14.5, sgst: 14.5, total: 329
  });
  assert.deepEqual(checkoutLines(checkout), [[5, 5], [12, 24]]);
  assert.deepEqual(summary(figures), summary(checkout));
  assert.deepEqual(invoiceLines(figures), checkoutLines(checkout));
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', () => {
  const order = { id: 1002, items: [rice(60, 10), ghee(400, 1)], coupon: 'SAVE10' };
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(summary(checkout), {
    subtotal: 1000, discount: 100, tax: 70.2, cgst: 35.1, sgst: 35.1, total: 970.2
  });
  assert.deepEqual(checkoutLines(checkout), [[5, 27], [12, 43.2]]);
  assert.deepEqual(summary(figures), summary(checkout));
  assert.deepEqual(invoiceLines(figures), checkoutLines(checkout));
});

test('CURRENT BEHAVIOUR: #1004 invoice honors the ₹150 SAVE10 cap', () => {
  const order = { id: 1004, items: [rice(56, 20), ghee(560, 2)], coupon: 'SAVE10' };
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(summary(checkout), {
    subtotal: 2240, discount: 150, tax: 177.65, cgst: 88.83, sgst: 88.82, total: 2267.65
  });
  assert.deepEqual(checkoutLines(checkout), [[5, 52.25], [12, 125.4]]);
  assert.deepEqual(summary(figures), summary(checkout));
  assert.deepEqual(invoiceLines(figures), checkoutLines(checkout));
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items with no coupon', () => {
  const order = {
    id: 1008,
    items: [
      { name: 'Tea', sku: 'TEA', price: 125, qty: 2, hsn: '0902' },
      { name: 'Coffee', sku: 'COFFEE', price: 150, qty: 1, hsn: '0901', gstRate: 18 }
    ],
    coupon: ''
  };
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(summary(figures), {
    subtotal: 400, discount: 0, tax: 72, cgst: 36, sgst: 36, total: 472
  });
  assert.deepEqual(invoiceLines(figures), [[18, 45], [18, 27]]);
  assert.deepEqual(summary(figures), summary(checkout));
  assert.deepEqual(invoiceLines(figures), checkoutLines(checkout));
});

test('invoice prints the checkout total and line GST for a capped SAVE10 order', () => {
  const items = [rice(56, 20), ghee(560, 2)];
  const coupon = 'SAVE10';
  const checkout = pricing.computeTotals(items, coupon);
  const order = { id: 1004, items, coupon, ...summary(checkout) };
  const figures = invoice.computeInvoiceFigures(order);

  assert.equal(checkout.discount, 150);
  assert.deepEqual(summary(figures), summary(checkout));
  assert.deepEqual(invoiceLines(figures), [[5, 52.25], [12, 125.4]]);
  assert.deepEqual(invoiceLines(figures), checkoutLines(checkout));

  const html = invoice.render(order);
  assert.match(html, /<td class="r">5%<\/td><td class="r">₹52\.25<\/td>/);
  assert.match(html, /<td class="r">12%<\/td><td class="r">₹125\.40<\/td>/);
  assert.match(html, /Gross Subtotal<\/td><td class="r">₹2240\.00/);
  assert.match(html, /Total GST\)<\/td><td class="r">₹177\.65/);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]*>-₹150\.00/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2267\.65/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice:/);
});
