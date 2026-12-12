const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function item(name, price, qty, hsn, gstRate) {
  return { name, price, qty, hsn, gstRate };
}

const orders = {
  mixedSlabs: {
    items: [item('Dal', 165, 2, '0713'), item('Ghee', 140, 2, '0405')]
  },
  save10: {
    coupon: 'SAVE10',
    items: [item('Rice', 640, 1, '1006'), item('Sunflower oil', 190, 2, '1512')]
  },
  cappedSave10: {
    coupon: 'SAVE10',
    items: [item('Groundnut oil', 1120, 2, '1508')]
  },
  fullRate: {
    items: [item('Tea', 140, 1, '0902', 18), item('Concentrate', 180, 2, '2106')]
  }
};

function summary({ subtotal, discount, tax, total }) {
  return [subtotal, discount, tax, total];
}

test('invoice uses the 5% and 12% HSN rates', () => {
  const order = orders.mixedSlabs;
  const figures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);
  assert.deepEqual(figures.rows.map(row => row.gstPercent), [5, 12]);
  assert.deepEqual(summary(figures), [610, 0, 50.1, 660.1]);
  assert.deepEqual(summary(checkout), [610, 0, 50.1, 660.1]);
});

test('invoice applies SAVE10 before tax', () => {
  const order = orders.save10;
  assert.deepEqual(summary(invoice.computeInvoiceFigures(order)), [1020, 102, 45.9, 963.9]);
  assert.deepEqual(summary(pricing.computeTotals(order.items, order.coupon)), [1020, 102, 45.9, 963.9]);
});

test('invoice caps the SAVE10 discount at ₹150', () => {
  const order = orders.cappedSave10;
  assert.deepEqual(summary(invoice.computeInvoiceFigures(order)), [2240, 150, 104.5, 2194.5]);
  assert.deepEqual(summary(pricing.computeTotals(order.items, order.coupon)), [2240, 150, 104.5, 2194.5]);
});

test('CURRENT BEHAVIOUR: 18% lines without coupons match checkout', () => {
  const order = orders.fullRate;
  assert.deepEqual(summary(invoice.computeInvoiceFigures(order)), [500, 0, 90, 590]);
  assert.deepEqual(summary(pricing.computeTotals(order.items, order.coupon)), [500, 0, 90, 590]);
});

test('invoice uses checkout totals, line GST, and the CGST and SGST split', () => {
  for (const [name, order] of Object.entries(orders)) {
    const figures = invoice.computeInvoiceFigures(order);
    const checkout = pricing.computeTotals(order.items, order.coupon);
    assert.deepEqual(summary(figures), summary(checkout), name);
    assert.deepEqual([figures.cgst, figures.sgst], [checkout.cgst, checkout.sgst], name);
    assert.deepEqual(
      figures.rows.map(row => [row.gstPercent, row.lineTax, row.line]),
      checkout.lines.map(line => [line.gstPercent, line.tax, line.gross]),
      name
    );
  }
});
