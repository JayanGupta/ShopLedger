const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const orders = {
  1001: { coupon: '', items: [line('Rice', '1006', 400), line('Ghee', '0405', 200)] },
  1002: { coupon: 'SAVE10', items: [line('Rice', '1006', 640)] },
  1004: { coupon: 'SAVE10', items: [line('Rice', '1006', 640, 3), line('Ghee', '0405', 320)] },
  1008: { coupon: '', items: [line('Tea', '0902', 100, 2, 18), line('Coffee', '0901', 150)] }
};

function line(name, hsn, price, qty = 1, gstRate) {
  return { name, hsn, price, qty, gstRate };
}

function compute(id) {
  const { items, coupon } = orders[id];
  const checkout = pricing.computeTotals(items, coupon);
  return { printed: invoice.computeInvoiceFigures({ id, items, coupon, total: checkout.total }), checkout };
}

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function gstRows(printed) {
  return printed.rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]);
}

test('#1001 prints the 5% and 12% HSN slabs', () => {
  const { printed, checkout } = compute(1001);
  assert.deepEqual(totals(printed), { subtotal: 600, discount: 0, tax: 44, cgst: 22, sgst: 22, total: 644 });
  assert.deepEqual(gstRows(printed), [[5, 20], [12, 24]]);
  assert.deepEqual(totals(printed), totals(checkout));
});

test('#1002 applies SAVE10 before GST', () => {
  const { printed, checkout } = compute(1002);
  assert.deepEqual(totals(printed), { subtotal: 640, discount: 64, tax: 28.80, cgst: 14.40, sgst: 14.40, total: 604.80 });
  assert.deepEqual(gstRows(printed), [[5, 28.80]]);
  assert.deepEqual(totals(printed), totals(checkout));
});

test('#1004 caps SAVE10 at ₹150 on a ₹2,240 subtotal', () => {
  const { printed, checkout } = compute(1004);
  assert.equal(printed.subtotal, 2240);
  assert.equal(printed.discount, 150);
  assert.deepEqual(totals(printed), totals(checkout));
});

test('CURRENT BEHAVIOUR: #1008 matches checkout for 18% items without a coupon', () => {
  const { printed, checkout } = compute(1008);
  assert.deepEqual(totals(printed), { subtotal: 350, discount: 0, tax: 63, cgst: 31.50, sgst: 31.50, total: 413 });
  assert.deepEqual(gstRows(printed), [[18, 36], [18, 27]]);
  assert.deepEqual(totals(printed), totals(checkout));
});

test('invoice matches checkout for mixed GST with capped SAVE10', () => {
  const { printed, checkout } = compute(1004);
  assert.deepEqual(totals(printed), {
    subtotal: 2240, discount: 150, tax: 125.40, cgst: 62.70, sgst: 62.70, total: 2215.40
  });
  assert.deepEqual(totals(printed), totals(checkout));
  assert.deepEqual(gstRows(printed), [[5, 89.57], [12, 35.83]]);

  const html = invoice.render({ id: 1004, ...orders[1004], total: checkout.total });
  assert.match(html, /Invoice Total<\/td><td[^>]*>₹2215\.40/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
