const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

const orders = {
  1001: {
    id: 1001,
    coupon: '',
    items: [item('Rice', 120, 5, '1006'), item('Ghee', 200, 2, '0405')]
  },
  1002: {
    id: 1002,
    coupon: 'SAVE10',
    items: [item('Rice', 120, 5, '1006', 5), item('Ghee', 200, 2, '0405', 12)]
  },
  1004: {
    id: 1004,
    coupon: 'SAVE10',
    items: [item('Rice', 140, 10, '1006'), item('Ghee', 420, 2, '0405')]
  },
  1008: {
    id: 1008,
    coupon: '',
    items: [item('Tea', 150, 2, '0902', 18), item('Coffee', 80, 3, '0901')]
  }
};

function compareFigures(id) {
  const order = orders[id];
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  return { billed, printed };
}

function totals({ subtotal, discount, tax, cgst, sgst, total }) {
  return { subtotal, discount, tax, cgst, sgst, total };
}

function invoiceRows(printed) {
  return printed.rows.map(({ line, gstPercent, lineTax }) => [line, gstPercent, lineTax]);
}

test('CURRENT BEHAVIOUR: #1001 invoice uses the 5% and 12% HSN slabs', () => {
  const { billed, printed } = compareFigures(1001);
  assert.deepEqual(totals(billed), { subtotal: 1000, discount: 0, tax: 78, cgst: 39, sgst: 39, total: 1078 });
  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(invoiceRows(printed), [[600, 5, 30], [400, 12, 48]]);
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', () => {
  const { billed, printed } = compareFigures(1002);
  assert.deepEqual(totals(billed), { subtotal: 1000, discount: 100, tax: 70.2, cgst: 35.1, sgst: 35.1, total: 970.2 });
  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(invoiceRows(printed), [[600, 5, 27], [400, 12, 43.2]]);
});

test('CURRENT BEHAVIOUR: #1004 invoice caps SAVE10 at 150 before GST', () => {
  const { billed, printed } = compareFigures(1004);
  assert.deepEqual(totals(billed), { subtotal: 2240, discount: 150, tax: 159.36, cgst: 79.68, sgst: 79.68, total: 2249.36 });
  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(invoiceRows(printed), [[1400, 5, 65.31], [840, 12, 94.05]]);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout with all items at 18% and no coupon', () => {
  const { billed, printed } = compareFigures(1008);
  assert.deepEqual(totals(billed), { subtotal: 540, discount: 0, tax: 97.2, cgst: 48.6, sgst: 48.6, total: 637.2 });
  assert.deepEqual(totals(printed), totals(billed));
  assert.deepEqual(invoiceRows(printed), [[300, 18, 54], [240, 18, 43.2]]);
});

test('printed invoice for #1004 shows checkout line GST and the capped discount', () => {
  const order = orders[1004];
  const billed = pricing.computeTotals(order.items, order.coupon);
  const html = invoice.render({ ...order, ...billed });
  assert.match(html, /<td class="r">5%<\/td><td class="r">₹65\.31<\/td>/);
  assert.match(html, /<td class="r">12%<\/td><td class="r">₹94\.05<\/td>/);
  assert.match(html, /Coupon Discount \(SAVE10\)<\/td><td[^>]+>-₹150\.00<\/td>/);
  assert.match(html, /Invoice Total<\/td><td class="r">₹2249\.36<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
