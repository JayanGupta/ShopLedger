'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Hand-written, in-memory fixtures: tests never load the application store or db.json.
function item(id, hsn, price, qty, gstRate) {
  const line = { id, name: 'Fixture item ' + id, sku: 'SKU-' + id, hsn, price, qty };
  if (gstRate !== undefined) line.gstRate = gstRate;
  return line;
}

const cases = [
  { id: 1001, items: [item(8, '0902', 140, 2), item(2, '0713', 165, 2)], coupon: '',
    checkout: [610, 0, 66.90, 676.90] },
  { id: 1002, items: [item(1, '1006', 640, 1), item(4, '1512', 190, 2)], coupon: 'SAVE10',
    checkout: [1020, 102, 45.90, 963.90] },
  { id: 1004, items: [item(5, '1508', 1120, 2)], coupon: 'SAVE10',
    checkout: [2240, 150, 104.50, 2194.50] },
  { id: 1008, items: [item(8, '0902', 140, 1), item(12, '2106', 180, 2)], coupon: '',
    checkout: [500, 0, 90, 590] }
];

function figures(result) {
  return [result.subtotal, result.discount, result.tax, result.total];
}

for (const fixture of cases) {
  test((fixture.id === 1008 ? 'CURRENT BEHAVIOUR: ' : 'REGRESSION: ') +
    'invoice matches checkout figures for order #' + fixture.id, () => {
    const order = { items: fixture.items, coupon: fixture.coupon };
    assert.deepEqual(figures(pricing.computeTotals(order.items, order.coupon)), fixture.checkout);
    assert.deepEqual(figures(invoice.computeInvoiceFigures(order)), fixture.checkout);
  });
}

test('REGRESSION: HSN-only 5% and 12% lines use their actual GST slabs', () => {
  const items = [item(1, '1006', 640, 1), item(7, '0405', 260, 1)];
  const checkout = pricing.computeTotals(items, '');
  const result = invoice.computeInvoiceFigures({ items, coupon: '' });
  assert.deepEqual(figures(checkout), [900, 0, 63.20, 963.20]);
  assert.deepEqual(figures(result), [900, 0, 63.20, 963.20]);
  assert.deepEqual(result.rows.map(row => row.gstPercent), [5, 12]);
});

test('CURRENT BEHAVIOUR: invoice rows retain display metadata without mutating order', () => {
  const order = { items: [item(1, '0902', 140, 2, 18)], coupon: '' };
  const before = structuredClone(order);
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(order, before);
  assert.deepEqual(result.rows[0], {
    name: 'Fixture item 1', sku: 'SKU-1', hsn: '0902', qty: 2, price: 140,
    gstPercent: 18, line: 280, lineTax: 50.40
  });
  assert.equal(result.cgst, 25.20);
  assert.equal(result.sgst, 25.20);
});

test('REGRESSION: SAVE10 invoice matches checkout after discount and per-line GST', () => {
  const order = { items: cases[1].items, coupon: 'SAVE10' };
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(result), [1020, 102, 45.90, 963.90]);
  assert.deepEqual(figures(result), figures(checkout));
  assert.deepEqual(result.rows.map(row => row.lineTax), [28.80, 17.10]);
  assert.deepEqual(result.rows.map(row => row.gstPercent), [5, 5]);
});

for (const [coupon, subtotal, discount] of [
  ['SAVE10', 499, 0], ['SAVE10', 500, 50], ['SAVE10', 1500, 150],
  ['SAVE10', 2240, 150], ['FLAT50', 299, 0], ['FLAT50', 300, 50],
  ['WELCOME', 4000, 100], ['WHOLESALE15', 1999, 0],
  ['WHOLESALE15', 2000, 300], ['WHOLESALE15', 4000, 400],
  ['DIWALI20', 2000, 0], ['UNKNOWN', 2000, 0], [' save10 ', 500, 50]
]) {
  test('coupon boundary: ' + JSON.stringify(coupon) + ' on ' + subtotal + ' discounts ' + discount, () => {
    const order = { items: [item(1, '1006', subtotal, 1)], coupon };
    const result = invoice.computeInvoiceFigures(order);
    assert.equal(result.discount, discount);
    assert.equal(result.tax, pricing.round2((subtotal - discount) * 0.05));
    assert.equal(result.total, pricing.round2(subtotal - discount + result.tax));
    assert.deepEqual(figures(result), figures(pricing.computeTotals(order.items, coupon)));
  });
}

test('explicit zero, decimal and percentage GST overrides take precedence over HSN', () => {
  const order = { items: [item(1, '0902', 100, 1, 0), item(2, '1006', 100, 1, 0.12),
    item(3, '1006', 100, 1, 12), item(4, 'unknown', 100, 1)], coupon: '' };
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(result), [400, 0, 42, 442]);
  assert.deepEqual(result.rows.map(row => row.gstPercent), [0, 12, 12, 18]);
  assert.deepEqual(result.rows.map(row => row.lineTax), [0, 12, 12, 18]);
});

test('line rounding and CGST/SGST split retain an odd paise', () => {
  const result = invoice.computeInvoiceFigures({ items: [item(1, '1006', 0.10, 1)] });
  assert.deepEqual(figures(result), [0.10, 0, 0.01, 0.11]);
  assert.equal(result.rows[0].lineTax, 0.01);
  assert.equal(result.cgst, 0.01);
  assert.equal(result.sgst, 0);
});

test('mixed slabs with a coupon retain checkout per-line rounding without mutating frozen input', () => {
  const items = Object.freeze([
    Object.freeze(item(1, '1006', 640, 1)),
    Object.freeze(item(2, '0405', 260, 1)),
    Object.freeze(item(3, '0902', 140, 1))
  ]);
  const order = Object.freeze({ items, coupon: 'SAVE10' });
  const result = invoice.computeInvoiceFigures(order);
  assert.deepEqual(figures(result), [1040, 104, 79.56, 1015.56]);
  assert.deepEqual(result.rows.map(row => row.lineTax), [28.80, 28.08, 22.68]);
  assert.equal(result.cgst, 39.78);
  assert.equal(result.sgst, 39.78);
});

test('empty orders produce zero figures and no rows', () => {
  assert.deepEqual(invoice.computeInvoiceFigures({}), {
    subtotal: 0, discount: 0, tax: 0, cgst: 0, sgst: 0, total: 0, rows: []
  });
});

test('printable SAVE10 invoice renders correct total and GST without reconciliation warning', () => {
  const html = invoice.render({ id: 1002, items: cases[1].items, coupon: 'SAVE10', total: 963.90 });
  assert.match(html, /Invoice Total<\/td><td class="r">₹963\.90/);
  assert.match(html, /Total GST\)<\/td><td class="r">₹45\.90/);
  assert.match(html, /-₹102\.00/);
  assert.match(html, />5%<\/td>/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
});
