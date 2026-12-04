const assert = require('node:assert/strict');
const { test } = require('node:test');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const orders = {
  1001: {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', sku: 'RICE', price: 100, qty: 5, hsn: '1006' },
      { name: 'Ghee', sku: 'GHEE', price: 240, qty: 1, hsn: '0405' }
    ]
  },
  1002: {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'RICE', price: 100, qty: 6, hsn: '1006' },
      { name: 'Ghee', sku: 'GHEE', price: 240, qty: 1, hsn: '0405' }
    ]
  },
  1004: {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', sku: 'RICE', price: 100, qty: 20, hsn: '1006' },
      { name: 'Ghee', sku: 'GHEE', price: 240, qty: 1, hsn: '0405' }
    ]
  },
  1008: {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', sku: 'TEA', price: 150, qty: 2, hsn: '0902' },
      { name: 'Coffee', sku: 'COFFEE', price: 200, qty: 1, hsn: '0901', gstRate: 18 }
    ]
  }
};

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function calculate(order) {
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);
  return { figures, checkout };
}

function lineGst(rows) {
  return rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]);
}

test('#1001 applies the 5% and 12% HSN slabs', () => {
  const { figures, checkout } = calculate(orders[1001]);
  assert.deepEqual(lineGst(figures.rows), [[5, 25], [12, 28.8]]);
  assert.deepEqual(totals(figures), {
    subtotal: 740, discount: 0, tax: 53.8, cgst: 26.9, sgst: 26.9, total: 793.8
  });
  assert.deepEqual(totals(figures), totals(checkout));
});

test('#1002 applies SAVE10 before GST', () => {
  const { figures, checkout } = calculate(orders[1002]);
  assert.deepEqual(lineGst(figures.rows), [[5, 27], [12, 25.92]]);
  assert.deepEqual(totals(figures), {
    subtotal: 840, discount: 84, tax: 52.92, cgst: 26.46, sgst: 26.46, total: 808.92
  });
  assert.deepEqual(totals(figures), totals(checkout));
});

test('#1004 caps SAVE10 at ₹150 before GST', () => {
  const { figures, checkout } = calculate(orders[1004]);
  assert.deepEqual(lineGst(figures.rows), [[5, 93.3], [12, 26.87]]);
  assert.deepEqual(totals(figures), {
    subtotal: 2240, discount: 150, tax: 120.17, cgst: 60.09, sgst: 60.08, total: 2210.17
  });
  assert.deepEqual(totals(figures), totals(checkout));
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for all-18% items without a coupon', () => {
  const { figures, checkout } = calculate(orders[1008]);
  assert.deepEqual(lineGst(figures.rows), [[18, 54], [18, 36]]);
  assert.deepEqual(totals(figures), {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590
  });
  assert.deepEqual(totals(figures), totals(checkout));
});

test('invoice prints the checkout GST by HSN and the capped pre-tax SAVE10 discount', () => {
  const order = orders[1004];
  const { figures, checkout } = calculate(order);
  assert.deepEqual(totals(figures), totals(checkout));
  assert.deepEqual(lineGst(figures.rows), [[5, 93.3], [12, 26.87]]);

  const html = invoice.render({ ...order, ...totals(checkout) });
  assert.match(html, /<td class="r">5%<\/td><td class="r">₹93\.30<\/td>/);
  assert.match(html, /<td class="r">12%<\/td><td class="r">₹26\.87<\/td>/);
  assert.match(html, /Total GST\)<\/td><td class="r">₹120\.17<\/td>/);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]*>-₹150\.00<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2210\.17<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
