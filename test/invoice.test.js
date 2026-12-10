const assert = require('node:assert/strict');
const test = require('node:test');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: '#1001-style mixed 5% and 12% HSN slabs',
    order: { id: 1001, items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 300, qty: 1, hsn: '0405' }
    ] },
    amounts: { subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546 },
    lines: [[5, 200, 10], [12, 300, 36]]
  },
  {
    name: '#1002 SAVE10 before line GST',
    order: { id: 1002, coupon: 'SAVE10', items: [
      { name: 'Rice', sku: 'GRN-001', price: 640, qty: 1, hsn: '1006' },
      { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' }
    ] },
    amounts: { subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90 },
    lines: [[5, 640, 28.80], [5, 380, 17.10]]
  },
  {
    name: '#1004 SAVE10 capped at ₹150',
    order: { id: 1004, coupon: 'SAVE10', items: [
      { name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }
    ] },
    amounts: { subtotal: 2240, discount: 150, tax: 104.50, cgst: 52.25, sgst: 52.25, total: 2194.50 },
    lines: [[5, 2240, 104.50]]
  },
  {
    name: '#1008-style all 18% GST with no coupon',
    order: { id: 1008, items: [
      { name: 'Tea', price: 300, qty: 1, hsn: '0902' },
      { name: 'Coffee', price: 100, qty: 2, hsn: '0901', gstRate: 18 }
    ] },
    amounts: { subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590 },
    lines: [[18, 300, 54], [18, 200, 36]]
  }
];

for (const { name, order, amounts, lines } of cases) {
  test('CURRENT BEHAVIOUR: ' + name, () => {
    const figures = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);

    for (const [key, expected] of Object.entries(amounts)) {
      assert.equal(figures[key], expected, key);
      assert.equal(checkout[key], expected, 'checkout ' + key);
    }
    assert.deepEqual(figures.rows.map((row) => [row.gstPercent, row.line, row.lineTax]), lines);
    assert.deepEqual(checkout.lines.map((row) => [row.gstPercent, row.gross, row.tax]), lines);
  });
}

test('CURRENT BEHAVIOUR: printed invoice warns when the saved total differs', () => {
  const { order, amounts } = cases[1];
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const matching = invoice.render({ ...order, total: checkout.total });
  assert.match(matching, /₹963\.90/);
  assert.match(matching, /₹45\.90/);
  assert.doesNotMatch(matching, /Accountant Reconciliation Notice/);

  const mismatched = invoice.render({ ...order, total: amounts.total - 1 });
  assert.match(mismatched, /Accountant Reconciliation Notice/);
  assert.match(mismatched, /by \+₹1\.00/);
});

test('a single coupon reduces the taxable amount in each GST slab', () => {
  const { order } = cases[0];
  const discounted = { ...order, coupon: 'SAVE10' };
  const checkout = pricing.computeTotals(discounted.items, discounted.coupon);
  const figures = invoice.computeInvoiceFigures(discounted);

  assert.equal(figures.discount, 50);
  assert.equal(figures.subtotal, checkout.subtotal);
  assert.deepEqual(figures.rows.map((row) => row.lineTax), [9, 32.40]);
  assert.equal(figures.tax, 41.40);
  assert.equal(figures.tax, checkout.tax);
  assert.equal(figures.total, 491.40);
  assert.equal(figures.total, checkout.total);
});
