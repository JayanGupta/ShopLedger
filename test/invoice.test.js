const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// These order lines carry HSN codes and omit gstRate, as checkout snapshots do.
function assertFigures(order, expectedInvoice, expectedCheckout) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);
  const { rows, ...invoiceTotals } = invoiceFigures;
  const { lines, taxable, ...checkoutTotals } = checkout;

  assert.deepEqual(invoiceTotals, expectedInvoice.totals, 'invoice totals');
  assert.deepEqual(
    rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax]),
    expectedInvoice.gstByLine,
    'invoice GST rate and amount per line'
  );
  assert.deepEqual(checkoutTotals, expectedCheckout.totals, 'checkout totals');
  assert.deepEqual(
    lines.map(({ gstPercent, tax }) => [gstPercent, tax]),
    expectedCheckout.gstByLine,
    'checkout GST rate and amount per line'
  );
}

test('CURRENT BEHAVIOUR: #1001 invoice uses 5% and 12% HSN slabs', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 400, qty: 1, hsn: '0405' }
    ]
  };

  const expected = {
    totals: { subtotal: 1040, discount: 0, tax: 80, cgst: 40, sgst: 40, total: 1120 },
    gstByLine: [[5, 32], [12, 48]]
  };
  assertFigures(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' }
    ]
  };

  const expected = {
    totals: { subtotal: 1020, discount: 102, tax: 45.90, cgst: 22.95, sgst: 22.95, total: 963.90 },
    gstByLine: [[5, 28.80], [5, 17.10]]
  };
  assertFigures(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1004 invoice respects the SAVE10 discount cap', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 800, qty: 2, hsn: '0405' }
    ]
  };

  const expected = {
    totals: { subtotal: 2240, discount: 150, tax: 209, cgst: 104.50, sgst: 104.50, total: 2299 },
    gstByLine: [[5, 29.86], [12, 179.14]]
  };
  assertFigures(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for 18% items without a coupon', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 300, qty: 2, hsn: '0902' },
      { name: 'Coffee', price: 250, qty: 1, hsn: '0901' }
    ]
  };
  const expected = {
    totals: { subtotal: 850, discount: 0, tax: 153, cgst: 76.50, sgst: 76.50, total: 1003 },
    gstByLine: [[18, 108], [18, 45]]
  };

  assertFigures(order, expected, expected);
});

test('invoice matches checkout across HSN slabs with a capped coupon', () => {
  const order = {
    id: 1009,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 400, qty: 2, hsn: '0405' },
      { name: 'Tea', price: 400, qty: 2, hsn: '0902' }
    ]
  };
  const expected = {
    totals: { subtotal: 2240, discount: 150, tax: 253.79, cgst: 126.90, sgst: 126.89, total: 2343.79 },
    gstByLine: [[5, 29.86], [12, 89.57], [18, 134.36]]
  };

  assertFigures(order, expected, expected);
});
