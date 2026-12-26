'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(hsn, price, qty = 1) {
  return { id: Number(hsn), sku: 'SKU-' + hsn, name: 'Item ' + hsn, price, qty, hsn };
}

function summary({ subtotal, discount, tax, total }) {
  return [subtotal, discount, tax, total];
}

const examples = [
  ['#1001 mixed slabs', [item('1006', 100), item('0405', 100)], '',
    [200, 0, 17, 217], [5, 12]],
  ['#1002 SAVE10', [item('0713', 340, 3)], 'SAVE10',
    [1020, 102, 45.9, 963.9], [5]],
  ['#1004 SAVE10 cap', [item('1006', 560, 4)], 'SAVE10',
    [2240, 150, 104.5, 2194.5], [5]],
  ['#1008 standard slab', [item('0902', 100)], '',
    [100, 0, 18, 118], [18]]
];

for (const [name, items, coupon, expected, rates] of examples) {
  test('Checkout parity: ' + name, () => {
    const checkout = pricing.computeTotals(items, coupon);
    const figures = invoice.computeInvoiceFigures({ items, coupon });
    assert.deepEqual(summary(checkout), expected);
    assert.deepEqual(summary(figures), expected);
    assert.deepEqual(figures.rows.map(row => row.gstPercent), rates);
  });
}

test('Regression: mixed slabs, odd paise and capped discounts match checkout', () => {
  const items = [item('1006', 1100.1), item('0405', 575, 2), item('0902', 45)];
  for (const coupon of ['SAVE10', ' flat50 ', 'WHOLESALE15', 'DIWALI20', '']) {
    const expected = pricing.computeTotals(items, coupon);
    const actual = invoice.computeInvoiceFigures({ items, coupon });
    assert.deepEqual(summary(actual), summary(expected));
    assert.equal(actual.cgst, expected.cgst);
    assert.equal(actual.sgst, expected.sgst);
    assert.deepEqual(actual.rows, expected.lines.map((line, i) => ({
      name: items[i].name, sku: items[i].sku, hsn: items[i].hsn,
      qty: items[i].qty, price: items[i].price, gstPercent: line.gstPercent,
      line: line.gross, lineTax: line.tax
    })));
  }
});

test('Invoice renders both halves of odd-paise GST and still warns on a real ledger difference', () => {
  const order = { id: 4, items: [item('1006', 100.2)], date: '15/03/2022', total: 105.21 };
  const html = invoice.render(order);
  assert.match(html, /CGST ₹2\.51 \+ SGST ₹2\.50/);
  assert.match(html, /Total GST.*₹5\.01/);
  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  assert.match(invoice.render({ ...order, total: 105.22 }), /Accountant Reconciliation Notice/);
});

test('Explicit GST overrides and the fallback rate follow checkout', () => {
  const items = [
    { ...item('1006', 100), gstRate: 12 },
    { ...item('0405', 100), gstRate: 0.05 },
    { ...item('0902', 100), gstRate: 0 },
    item('9999', 100)
  ];
  const figures = invoice.computeInvoiceFigures({ items, coupon: 'SAVE10' });
  assert.deepEqual(figures.rows.map(row => row.gstPercent), [12, 5, 0, 18]);
  assert.deepEqual(summary(figures), [400, 0, 35, 435]);
});
