'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, hsn, price, qty, gstRate) {
  const item = { name, sku, hsn, price, qty };
  if (gstRate !== undefined) item.gstRate = gstRate;
  return item;
}

function assertCurrentFigures(order, expectedInvoice, expectedPricing) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(
    [
      invoiceFigures.subtotal,
      invoiceFigures.discount,
      invoiceFigures.tax,
      invoiceFigures.cgst,
      invoiceFigures.sgst,
      invoiceFigures.total
    ],
    expectedInvoice.summary
  );
  assert.deepEqual(
    invoiceFigures.rows.map((row) => [row.hsn, row.gstPercent, row.line, row.lineTax]),
    expectedInvoice.rows
  );
  assert.deepEqual(
    [
      pricingFigures.subtotal,
      pricingFigures.discount,
      pricingFigures.tax,
      pricingFigures.cgst,
      pricingFigures.sgst,
      pricingFigures.total
    ],
    expectedPricing
  );
}

test('CURRENT BEHAVIOUR: #1001 mixed 5% and 12% items without a coupon', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      line('Unpolished Toor Dal 1kg', 'GRN-002', '0713', 165, 2, 5),
      line('A2 Gir Cow Ghee 500ml', 'DRY-001', '0405', 450, 1, 12)
    ]
  };

  assertCurrentFigures(
    order,
    { summary: [780, 0, 70.5, 35.25, 35.25, 850.5], rows: [['0713', 5, 330, 16.5], ['0405', 12, 450, 54]] },
    [780, 0, 70.5, 35.25, 35.25, 850.5]
  );
});

test('INVOICE MATCHES CHECKOUT: #1002 SAVE10 discount and GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      line('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1, 5),
      line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2, 5)
    ]
  };

  assertCurrentFigures(
    order,
    { summary: [1020, 102, 45.9, 22.95, 22.95, 963.9], rows: [['1006', 5, 640, 28.8], ['1512', 5, 380, 17.1]] },
    [1020, 102, 45.9, 22.95, 22.95, 963.9]
  );
});

test('INVOICE MATCHES CHECKOUT: #1004 SAVE10 discount respects the ₹150 cap', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2, 5)
    ]
  };

  assertCurrentFigures(
    order,
    { summary: [2240, 150, 104.5, 52.25, 52.25, 2194.5], rows: [['1508', 5, 2240, 104.5]] },
    [2240, 150, 104.5, 52.25, 52.25, 2194.5]
  );
});

test('CURRENT BEHAVIOUR: #1008 all-18% items without a coupon', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1, 18),
      line('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2, 18)
    ]
  };

  assertCurrentFigures(
    order,
    { summary: [500, 0, 90, 45, 45, 590], rows: [['0902', 18, 140, 25.2], ['2106', 18, 360, 64.8]] },
    [500, 0, 90, 45, 45, 590]
  );
});

test('INVOICE MATCHES CHECKOUT: mixed HSN slabs and capped SAVE10 discount are applied before GST', () => {
  const order = {
    id: 1010,
    coupon: 'SAVE10',
    items: [
      line('Rice', 'GRN-001', '1006', 1000, 1),
      line('Ghee', 'DRY-001', '0405', 1000, 1)
    ]
  };

  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const pricingFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual(
    [invoiceFigures.subtotal, invoiceFigures.discount, invoiceFigures.tax, invoiceFigures.cgst, invoiceFigures.sgst, invoiceFigures.total],
    [pricingFigures.subtotal, pricingFigures.discount, pricingFigures.tax, pricingFigures.cgst, pricingFigures.sgst, pricingFigures.total]
  );
  assert.deepEqual(
    invoiceFigures.rows.map((row) => [row.hsn, row.gstPercent, row.line, row.lineTax]),
    [['1006', 5, 1000, 46.25], ['0405', 12, 1000, 111]]
  );
  assert.deepEqual(
    [invoiceFigures.subtotal, invoiceFigures.discount, invoiceFigures.tax, invoiceFigures.cgst, invoiceFigures.sgst, invoiceFigures.total],
    [2000, 150, 157.25, 78.63, 78.62, 2007.25]
  );
});
