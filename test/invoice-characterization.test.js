'use strict';

// Ticket 1 GREEN: only intentionally corrected invoice behavior is updated.
// Original source and pre-fix results: docs/ticket-1-baseline.json.
// Run: node --test test/invoice-characterization.test.js
// No server/store import, production database access, or filesystem writes.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const pricing = require('../lib/pricing');
const tax = require('../lib/tax');
const coupons = require('../lib/coupons');
const invoice = require('../lib/invoice');
const reports = require('../lib/reports');
const fixtures = require('./fixtures/invoice-orders.json');

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
freeze(fixtures);

function line(hsn, price = 100, qty = 1, extra = {}) {
  return { id: 1, name: 'Isolated test item', sku: 'TEST', hsn, price, qty, ...extra };
}
function figures(value) {
  return { subtotal: value.subtotal, discount: value.discount, tax: value.tax, total: value.total };
}
function orderWith(items, coupon = '') {
  return { id: 1, date: '01/01/2022', items, coupon };
}

// Literal expectations derived from fixture amounts and the two source formulas;
// never calculate expected invoice amounts using production pricing helpers.
const known = [
  { id: 1001, sub: 610, discount: 0, tax: 66.9, total: 676.9,
    invoiceDiscount: 0, invoiceTax: 66.9, invoiceTotal: 676.9, delta: 0 },
  { id: 1002, sub: 1020, discount: 102, tax: 45.9, total: 963.9,
    invoiceDiscount: 102, invoiceTax: 45.9, invoiceTotal: 963.9, delta: 0 },
  { id: 1004, sub: 2240, discount: 150, tax: 104.5, total: 2194.5,
    invoiceDiscount: 150, invoiceTax: 104.5, invoiceTotal: 2194.5, delta: 0 },
  { id: 1007, sub: 1280, discount: 0, tax: 127, total: 1407,
    invoiceDiscount: 0, invoiceTax: 127, invoiceTotal: 1407, delta: 0 },
  { id: 1008, sub: 500, discount: 0, tax: 90, total: 590,
    invoiceDiscount: 0, invoiceTax: 90, invoiceTotal: 590, delta: 0 }
];

for (const expected of known) {
  test(`order #${expected.id}: characterize stored, checkout, invoice and rendered warning`, t => {
    const order = fixtures.find(o => o.id === expected.id);
    assert.ok(order);
    const before = JSON.stringify(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const printed = invoice.computeInvoiceFigures(order);
    const ledgerExpected = { subtotal: expected.sub, discount: expected.discount,
      tax: expected.tax, total: expected.total };
    const invoiceExpected = { subtotal: expected.sub, discount: expected.invoiceDiscount,
      tax: expected.invoiceTax, total: expected.invoiceTotal };
    t.diagnostic(JSON.stringify({ order: order.id, expectedCheckout: ledgerExpected,
      observedCheckout: figures(checkout), expectedInvoice: invoiceExpected,
      observedInvoice: figures(printed) }));
    assert.deepEqual(figures(order), ledgerExpected);
    assert.deepEqual(figures(checkout), ledgerExpected);
    assert.deepEqual(figures(printed), invoiceExpected);
    assert.equal(Math.round((printed.total - checkout.total) * 100), Math.round(expected.delta * 100));
    assert.ok(order.items.every(it => !Object.hasOwn(it, 'gstRate')));
    assert.deepEqual(printed.rows.map(row => [row.gstPercent, row.lineTax]),
      checkout.lines.map(row => [row.gstPercent, row.tax]));
    assert.deepEqual([printed.cgst, printed.sgst], [checkout.cgst, checkout.sgst]);
    const html = invoice.render(order);
    assert.equal(html.includes('Accountant Reconciliation Notice:'), expected.delta !== 0);
    assert.ok(html.includes('₹' + expected.invoiceTotal.toFixed(2)));
    assert.equal(JSON.stringify(order), before, 'calculations must not mutate fixture');
  });
}

const slabs = [
  ['1006', 5], ['0713', 5], ['1104', 5], ['1512', 5], ['1508', 5], ['1701', 5],
  ['0405', 12], ['0904', 12], ['0902', 18], ['0901', 18], ['2106', 18]
];
for (const [hsn, percent] of slabs) {
  test(`HSN ${hsn}: checkout and invoice both use ${percent}%`, () => {
    const item = line(hsn);
    assert.equal(tax.getRateForItem(item), percent / 100);
    assert.equal(tax.getSlabPercent(item), percent);
    assert.deepEqual(figures(pricing.computeTotals([item], '')),
      { subtotal: 100, discount: 0, tax: percent, total: 100 + percent });
    assert.deepEqual(figures(invoice.computeInvoiceFigures(orderWith([item]))),
      { subtotal: 100, discount: 0, tax: percent, total: 100 + percent });
  });
}

test('unknown/missing HSN and longer HSN use fallback, not prefix matching', () => {
  for (const item of [null, {}, line('9999'), line('100610')]) {
    assert.equal(tax.getRateForItem(item), 0.18);
  }
});

for (const [rate, checkoutTax, invoiceTax] of [[5, 5, 5], [0.05, 5, 5], [0, 0, 0]]) {
  test(`explicit gstRate=${rate}: characterize decimal/percentage/zero interpretation`, () => {
    const item = line('0902', 100, 1, { gstRate: rate });
    assert.equal(pricing.computeTotals([item], '').tax, checkoutTax);
    assert.equal(invoice.computeInvoiceFigures(orderWith([item])).tax, invoiceTax);
  });
}

const couponCases = [
  ['SAVE10', 499.99, false, 0], ['SAVE10', 500, true, 50],
  ['SAVE10', 1500, true, 150], ['SAVE10', 2240, true, 150],
  ['FLAT50', 299.99, false, 0], ['FLAT50', 300, true, 50],
  ['WELCOME', 100, true, 5], ['WELCOME', 3000, true, 100],
  ['WHOLESALE15', 1999.99, false, 0], ['WHOLESALE15', 2000, true, 300],
  ['WHOLESALE15', 3000, true, 400], ['DIWALI20', 2000, false, 0],
  ['UNKNOWN', 1000, false, 0], ['', 1000, true, 0]
];
for (const [code, subtotal, valid, discount] of couponCases) {
  test(`coupon ${code || '(none)'} at ${subtotal}: eligibility and discount ${discount}`, () => {
    assert.equal(coupons.validate(code, subtotal).valid, valid);
    assert.equal(coupons.calculateDiscount(subtotal, code), discount);
    assert.equal(pricing.discount(subtotal, code), discount);
  });
}

test('checkout and invoice both normalize coupon whitespace/case', () => {
  assert.equal(coupons.normalizeCode(' save10 '), 'SAVE10');
  assert.equal(pricing.computeTotals([line('1006', 1000)], ' save10 ').discount, 100);
  assert.equal(invoice.computeInvoiceFigures(orderWith([line('1006', 1000)], ' save10 ')).discount, 100);
});

test('flat discount allocation across mixed GST slabs precedes checkout tax', () => {
  const items = [line('0405', 260), line('0902', 140, 1, { id: 2 })];
  const checkout = pricing.computeTotals(items, 'FLAT50');
  assert.deepEqual(checkout.lines.map(l => [l.discount, l.taxable, l.tax]),
    [[32.5, 227.5, 27.3], [17.5, 122.5, 22.05]]);
  assert.deepEqual(figures(checkout), { subtotal: 400, discount: 50, tax: 49.35, total: 399.35 });
  assert.deepEqual(figures(invoice.computeInvoiceFigures(orderWith(items, 'FLAT50'))),
    { subtotal: 400, discount: 50, tax: 49.35, total: 399.35 });
});

test('invoice respects inactive coupons and minimum spend, preventing invalid discounts', () => {
  const cases = [
    ['DIWALI20', 1000, 0, 1180],
    ['SAVE10', 100, 0, 118],
    ['FLAT50', 20, 0, 23.6]
  ];
  for (const [code, price, discount, total] of cases) {
    assert.equal(coupons.validate(code, price).valid, false);
    assert.equal(pricing.computeTotals([line('0902', price)], code).discount, 0);
    const printed = invoice.computeInvoiceFigures(orderWith([line('0902', price)], code));
    assert.equal(printed.discount, discount);
    assert.equal(printed.total, total);
  }
});

test('invoice respects all active percentage coupon caps', () => {
  for (const [code, checkoutDiscount, invoiceDiscount] of [
    ['SAVE10', 150, 150], ['WELCOME', 100, 100], ['WHOLESALE15', 400, 400]
  ]) {
    const items = [line('0902', 3000)];
    assert.equal(pricing.computeTotals(items, code).discount, checkoutDiscount);
    assert.equal(invoice.computeInvoiceFigures(orderWith(items, code)).discount, invoiceDiscount);
  }
});

test('rounding: checkout and invoice both sum per-line rounded GST', () => {
  const items = [1, 2, 3].map(id => line('0902', 0.03, 1, { id }));
  const checkout = pricing.computeTotals(items, '');
  const printed = invoice.computeInvoiceFigures(orderWith(items));
  assert.deepEqual(checkout.lines.map(l => l.tax), [0.01, 0.01, 0.01]);
  assert.deepEqual(figures(checkout), { subtotal: 0.09, discount: 0, tax: 0.03, total: 0.12 });
  assert.deepEqual(printed.rows.map(l => l.lineTax), [0.01, 0.01, 0.01]);
  assert.deepEqual(figures(printed), { subtotal: 0.09, discount: 0, tax: 0.03, total: 0.12 });
});

test('rounding: proportional line discounts can exceed cart discount by one paisa', () => {
  const items = [1, 2, 3].map(id => line('1006', 0.1, 1, { id }));
  const checkout = pricing.computeTotals(items, 'WELCOME');
  assert.equal(checkout.discount, 0.02);
  assert.deepEqual(checkout.lines.map(l => l.discount), [0.01, 0.01, 0.01]);
  assert.deepEqual(checkout.lines.map(l => l.taxable), [0.09, 0.09, 0.09]);
  assert.equal(checkout.taxable, 0.28); // line taxable amounts sum to 0.27
  assert.equal(checkout.total, 0.28);
});

test('rounding: half-paisa and odd-paisa CGST/SGST split', () => {
  assert.equal(pricing.round2(1.005), 1.01);
  assert.equal(tax.round2(1.005), 1.01);
  assert.deepEqual(tax.splitCgstSgst(0.01), { cgst: 0.01, sgst: 0 });
  const checkout = pricing.computeTotals([line('1006', 0.1)], '');
  const printed = invoice.computeInvoiceFigures(orderWith([line('1006', 0.1, 1, { gstRate: 5 })]));
  assert.equal(checkout.tax, 0.01);
  assert.deepEqual([checkout.cgst, checkout.sgst], [0.01, 0]);
  assert.deepEqual([printed.tax, printed.cgst, printed.sgst], [0.01, 0.01, 0]);
});

test('invoice ignores saved figures when computing its financial amounts', () => {
  const order = structuredClone(fixtures[0]);
  Object.assign(order, { subtotal: 1, discount: 2, tax: 3, total: 4 });
  assert.deepEqual(figures(invoice.computeInvoiceFigures(order)),
    { subtotal: 610, discount: 0, tax: 66.9, total: 676.9 });
});

test('matching totals also have matching tax and discount after the invoice fix', () => {
  const order = orderWith([line('0902')], 'WELCOME');
  Object.assign(order, figures(pricing.computeTotals(order.items, order.coupon)));
  assert.deepEqual(figures(order), { subtotal: 100, discount: 5, tax: 17.1, total: 112.1 });
  assert.deepEqual(figures(invoice.computeInvoiceFigures(order)),
    { subtotal: 100, discount: 5, tax: 17.1, total: 112.1 });
  assert.equal(invoice.render(order).includes('Accountant Reconciliation Notice:'), false);
  const reconciliation = reports.getGstReconciliation({ orders: [order] });
  assert.equal(reconciliation.mismatchCount, 0);
  assert.equal(reconciliation.rows[0].delta, 0);
  assert.equal(reconciliation.rows[0].matched, true);
});

test('reconciliation includes pending #1007 and matches all five isolated fixtures', () => {
  const result = reports.getGstReconciliation({ orders: fixtures });
  assert.equal(result.totalChecked, 5);
  assert.equal(result.mismatchCount, 0);
  assert.equal(result.totalDelta, 0);
  assert.deepEqual(result.rows.map(r => [r.orderId, r.matched, r.delta]),
    [[1001, true, 0], [1002, true, 0], [1004, true, 0],
      [1007, true, 0], [1008, true, 0]]);
});
