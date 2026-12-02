const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function assertFigures(order, expectedInvoice, expectedCheckout) {
  const { rows, ...invoiceTotals } = invoice.computeInvoiceFigures(order);
  const checkout = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    ...invoiceTotals,
    lineGst: rows.map(({ gstPercent, lineTax }) => [gstPercent, lineTax])
  }, expectedInvoice);
  assert.deepEqual({
    subtotal: checkout.subtotal,
    discount: checkout.discount,
    tax: checkout.tax,
    cgst: checkout.cgst,
    sgst: checkout.sgst,
    total: checkout.total,
    lineGst: checkout.lines.map(({ gstPercent, tax }) => [gstPercent, tax])
  }, expectedCheckout);
}

test('CURRENT BEHAVIOUR: #1001 model uses the checkout HSN slabs on the invoice', () => {
  // Checkout order lines carry HSN and can omit gstRate.
  const order = {
    items: [
      { name: 'Rice', price: 150, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 310, qty: 1, hsn: '0405' }
    ],
    coupon: ''
  };

  const expected = {
    subtotal: 610, discount: 0, tax: 52.2, cgst: 26.1, sgst: 26.1,
    total: 662.2, lineGst: [[5, 15], [12, 37.2]]
  };

  assertFigures(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1002 model applies SAVE10 before invoice GST', () => {
  const order = {
    items: [
      { name: 'Rice', price: 150, qty: 4, hsn: '1006' },
      { name: 'Sunflower oil', price: 210, qty: 2, hsn: '1512' }
    ],
    coupon: 'SAVE10'
  };

  const expected = {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95,
    total: 963.9, lineGst: [[5, 27], [5, 18.9]]
  };

  assertFigures(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1004 model honors the INR 150 SAVE10 cap on the invoice', () => {
  const order = {
    items: [{ name: 'Groundnut oil', price: 280, qty: 8, hsn: '1508' }],
    coupon: 'SAVE10'
  };

  const expected = {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25,
    total: 2194.5, lineGst: [[5, 104.5]]
  };

  assertFigures(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1008 model matches checkout at 18% with no coupon', () => {
  const order = {
    items: [
      { name: 'Tea', price: 150, qty: 2, hsn: '0902', gstRate: 18 },
      { name: 'Syrup', price: 200, qty: 1, hsn: '2106' }
    ],
    coupon: ''
  };
  const expected = {
    subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45,
    total: 590, lineGst: [[18, 54], [18, 36]]
  };

  assertFigures(order, expected, expected);
});

test('invoice matches checkout with mixed GST slabs and a capped coupon', () => {
  const order = {
    items: [
      { name: 'Rice', price: 300, qty: 4, hsn: '1006' },
      { name: 'Ghee', price: 520, qty: 2, hsn: '0405' }
    ],
    coupon: 'SAVE10'
  };
  const expected = {
    subtotal: 2240, discount: 150, tax: 172.42, cgst: 86.21, sgst: 86.21,
    total: 2262.42, lineGst: [[5, 55.98], [12, 116.44]]
  };

  assertFigures(order, expected, expected);
});
