const assert = require('node:assert/strict');
const test = require('node:test');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function assertFigures(order, expectedInvoice, expectedCheckout) {
  const { rows, ...invoiceTotals } = invoice.computeInvoiceFigures(order);
  const { lines, taxable, ...checkoutTotals } = pricing.computeTotals(order.items, order.coupon);

  assert.deepStrictEqual({
    ...invoiceTotals,
    gst: rows.map(({ gstPercent, lineTax }) => ({ gstPercent, tax: lineTax })),
  }, expectedInvoice, 'invoice figures');

  assert.deepStrictEqual({
    ...checkoutTotals,
    gst: lines.map(({ gstPercent, tax }) => ({ gstPercent, tax })),
  }, expectedCheckout, 'checkout figures');
}

test('CURRENT BEHAVIOUR: #1001 invoice applies 5% and 12% HSN slab rates without a coupon', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      { name: 'Rice', price: 100, qty: 2, hsn: '1006' },
      { name: 'Ghee', price: 150, qty: 2, hsn: '0405' },
    ],
  };

  const expected = {
    subtotal: 500, discount: 0, tax: 46, cgst: 23, sgst: 23, total: 546,
    gst: [{ gstPercent: 5, tax: 10 }, { gstPercent: 12, tax: 36 }],
  };
  assertFigures(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1002 invoice applies SAVE10 before 5% HSN slab GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 640, qty: 1, hsn: '1006' },
      { name: 'Sunflower oil', price: 190, qty: 2, hsn: '1512' },
    ],
  };

  const expected = {
    subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
    gst: [{ gstPercent: 5, tax: 28.8 }, { gstPercent: 5, tax: 17.1 }],
  };
  assertFigures(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1004 invoice respects the SAVE10 cap with 5% HSN slab GST', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [{ name: 'Groundnut oil', price: 1120, qty: 2, hsn: '1508' }],
  };

  const expected = {
    subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
    gst: [{ gstPercent: 5, tax: 104.5 }],
  };
  assertFigures(order, expected, expected);
});

test('CURRENT BEHAVIOUR: #1008 invoice matches checkout for 18% items without a coupon', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      { name: 'Tea', price: 140, qty: 2, hsn: '0902', gstRate: 18 },
      { name: 'Coffee', price: 200, qty: 1, hsn: '0901' },
    ],
  };

  const expected = {
    subtotal: 480, discount: 0, tax: 86.4, cgst: 43.2, sgst: 43.2, total: 566.4,
    gst: [{ gstPercent: 18, tax: 50.4 }, { gstPercent: 18, tax: 36 }],
  };
  assertFigures(order, expected, expected);
});

test('invoice matches checkout for mixed HSN slabs and a capped SAVE10 coupon', () => {
  const order = {
    id: 1010,
    coupon: 'SAVE10',
    items: [
      { name: 'Rice', price: 1000, qty: 1, hsn: '1006' },
      { name: 'Ghee', price: 1000, qty: 1, hsn: '0405' },
      { name: 'Tea', price: 240, qty: 1, hsn: '0902' },
    ],
  };

  const expected = {
    subtotal: 2240, discount: 150, tax: 198.92, cgst: 99.46, sgst: 99.46, total: 2288.92,
    gst: [{ gstPercent: 5, tax: 46.65 }, { gstPercent: 12, tax: 111.96 }, { gstPercent: 18, tax: 40.31 }],
  };
  assertFigures(order, expected, expected);

  const original = invoice.computeInvoiceFigures(order);
  const saved = invoice.computeInvoiceFigures({
    id: order.id,
    coupon: 'RETIRED_SAVE10',
    items: order.items,
    subtotal: expected.subtotal,
    discount: expected.discount,
    tax: expected.tax,
    total: expected.total,
  });
  assert.deepStrictEqual(saved, original, 'saved-order reprint');
});
