const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(hsn, price, qty) {
  // Checkout stores HSN and omits the optional gstRate override.
  return { id: Number(hsn), name: hsn, sku: 'SKU-' + hsn, hsn, price, qty };
}

const cases = [
  { name: '#1001 mixed slabs', items: [item('1006', 100, 1), item('0405', 100, 2)],
    coupon: '', checkout: [300, 0, 29, 329], printed: [300, 0, 29, 329], lineTaxes: [5, 24] },
  { name: '#1002 SAVE10', items: [item('1006', 640, 1), item('1512', 190, 2)],
    coupon: 'SAVE10', checkout: [1020, 102, 45.9, 963.9], printed: [1020, 102, 45.9, 963.9], lineTaxes: [28.8, 17.1] },
  { name: '#1004 capped SAVE10', items: [item('1508', 1120, 2)],
    coupon: 'SAVE10', checkout: [2240, 150, 104.5, 2194.5], printed: [2240, 150, 104.5, 2194.5], lineTaxes: [104.5] },
  { name: '#1008 all 18%', items: [item('0902', 140, 1), item('2106', 180, 2)],
    coupon: '', checkout: [500, 0, 90, 590], printed: [500, 0, 90, 590], lineTaxes: [25.2, 64.8] }
];

function amounts(figures) {
  return [figures.subtotal, figures.discount, figures.tax, figures.total];
}

for (const order of cases) {
  test(order.name, () => {
    const billed = pricing.computeTotals(order.items, order.coupon);
    const printed = invoice.computeInvoiceFigures(order);
    assert.deepEqual(amounts(billed), order.checkout);
    assert.deepEqual(amounts(printed), order.printed);
    assert.deepEqual(printed.rows.map(row => row.lineTax), order.lineTaxes);
  });
}

test('invoice breakdown agrees with checkout', () => {
  const order = { items: [item('1006', 501, 1), item('0405', 101, 1),
    { ...item('0902', 99, 1), gstRate: 0.12 }], coupon: 'SAVE10' };
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.deepEqual(amounts(printed), amounts(billed));
  assert.deepEqual([printed.cgst, printed.sgst], [billed.cgst, billed.sgst]);
  assert.deepEqual(printed.rows.map(r => [r.sku, r.gstPercent, r.line, r.lineTax]),
    billed.lines.map((l, i) => [order.items[i].sku, l.gstPercent, l.gross, l.tax]));
});
